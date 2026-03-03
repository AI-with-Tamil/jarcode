import OpenAI from "openai";

import type { Delta, Message, ModelConfig } from "../agent/types";
import type { ToolDefinition } from "../tools/interface";
import type { LLMProvider } from "./interface";

type OpenAIChatChunk =
  OpenAI.Chat.Completions.ChatCompletionChunk;

type OpenAIMessageParam =
  OpenAI.Chat.Completions.ChatCompletionMessageParam;

type OpenAITool =
  OpenAI.Chat.Completions.ChatCompletionTool;

type OpenAIClientLike = {
  chat: {
    completions: {
      create(params: {
        max_tokens: number;
        messages: OpenAIMessageParam[];
        model: string;
        stream: true;
        tool_choice: "auto";
        tools: OpenAITool[];
      }): Promise<AsyncIterable<OpenAIChatChunk>>;
    };
  };
};

type OpenAIProviderOptions = {
  apiKey: string;
  client?: OpenAIClientLike;
  maxContextTokens?: number;
  maxOutputTokens?: number;
  modelId?: string;
};

function toOpenAIMessages(messages: Message[]): OpenAIMessageParam[] {
  return messages.map((message) => {
    if (message.role === "tool") {
      if (!message.toolCallId) {
        throw new Error("Tool messages require a toolCallId");
      }

      return {
        role: "tool",
        content: message.content,
        tool_call_id: message.toolCallId,
      };
    }

    return {
      role: message.role,
      content: message.content,
    };
  });
}

function toOpenAITools(tools: ToolDefinition[]): OpenAITool[] {
  return tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: {
        type: "object",
        ...tool.inputSchema,
      },
    },
  }));
}

/** OpenAI-backed provider implementation for the shared LLM contract. */
export class OpenAIProvider implements LLMProvider {
  public readonly model: ModelConfig;

  private readonly client: OpenAIClientLike;

  public constructor(options: OpenAIProviderOptions) {
    this.client = options.client ?? new OpenAI({ apiKey: options.apiKey });
    this.model = {
      id: options.modelId ?? "gpt-4o",
      provider: "openai",
      maxContextTokens: options.maxContextTokens ?? 128_000,
      maxOutputTokens: options.maxOutputTokens ?? 4_096,
      supportsStreaming: true,
      supportsToolUse: true,
    };
  }

  public async *chat(
    messages: Message[],
    tools: ToolDefinition[],
  ): AsyncGenerator<Delta> {
    try {
      const stream = await this.client.chat.completions.create({
        model: this.model.id,
        max_tokens: this.model.maxOutputTokens,
        messages: toOpenAIMessages(messages),
        tools: toOpenAITools(tools),
        tool_choice: "auto",
        stream: true,
      });

      const finishedToolCalls = new Set<string>();

      for await (const chunk of stream) {
        const choice = chunk.choices[0];
        if (!choice) {
          continue;
        }

        const textDelta = choice.delta.content;
        if (typeof textDelta === "string" && textDelta.length > 0) {
          yield {
            type: "text",
            content: textDelta,
          };
        }

        const toolCalls = choice.delta.tool_calls ?? [];
        for (const toolCall of toolCalls) {
          if (toolCall.id && !finishedToolCalls.has(toolCall.id)) {
            yield {
              type: "tool_call_start",
              toolCall: {
                id: toolCall.id,
                name: toolCall.function?.name,
              },
            };
            finishedToolCalls.add(toolCall.id);
          }

          if (toolCall.id && typeof toolCall.function?.arguments === "string") {
            yield {
              type: "tool_call_delta",
              toolCall: {
                id: toolCall.id,
                arguments: toolCall.function.arguments,
              },
            };
          }
        }

        if (choice.finish_reason === "tool_calls") {
          for (const toolCall of toolCalls) {
            if (toolCall.id) {
              yield {
                type: "tool_call_end",
                toolCall: { id: toolCall.id },
              };
            }
          }
        }
      }
    } catch (error: unknown) {
      yield {
        type: "error",
        content: error instanceof Error ? error.message : "Unknown OpenAI error",
      };
    }
  }

  public async countTokens(messages: Message[]): Promise<number> {
    const characterCount = messages.reduce(
      (total, message) => total + message.content.length,
      0,
    );

    return Math.ceil(characterCount / 4);
  }
}
