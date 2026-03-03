import Anthropic from "@anthropic-ai/sdk";

import type { Delta, Message, ModelConfig } from "../agent/types";
import type { LLMProvider } from "./interface";
import type { ToolDefinition } from "../tools/interface";

type AnthropicProviderOptions = {
  apiKey: string;
  modelId?: string;
  maxContextTokens?: number;
  maxOutputTokens?: number;
};

type AnthropicMessageParam = Anthropic.MessageParam;
type AnthropicToolParam = Anthropic.Tool;

function toAnthropicMessages(messages: Message[]): AnthropicMessageParam[] {
  return messages.map((message) => {
    if (message.role === "tool") {
      if (!message.toolCallId) {
        throw new Error("Tool messages require a toolCallId");
      }

      return {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: message.toolCallId,
            content: message.content,
          },
        ],
      };
    }

    return {
      role: message.role,
      content: message.content,
    };
  });
}

function toAnthropicTools(tools: ToolDefinition[]): AnthropicToolParam[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: {
      type: "object",
      ...tool.inputSchema,
    },
  }));
}

function createToolStartDelta(
  block: Anthropic.ToolUseBlock,
): Delta {
  return {
    type: "tool_call_start",
    toolCall: {
      id: block.id,
      name: block.name,
    },
  };
}

function createToolInputDelta(
  toolCallId: string,
  partialJson: string,
): Delta {
  return {
    type: "tool_call_delta",
    toolCall: {
      id: toolCallId,
      arguments: partialJson,
    },
  };
}

function createToolEndDelta(toolCallId: string): Delta {
  return {
    type: "tool_call_end",
    toolCall: {
      id: toolCallId,
    },
  };
}

/** Anthropic-backed provider implementation for the shared LLM contract. */
export class AnthropicProvider implements LLMProvider {
  public readonly model: ModelConfig;

  private readonly client: Anthropic;

  public constructor(options: AnthropicProviderOptions) {
    this.client = new Anthropic({ apiKey: options.apiKey });
    this.model = {
      id: options.modelId ?? "claude-3-5-sonnet-latest",
      provider: "anthropic",
      maxContextTokens: options.maxContextTokens ?? 200_000,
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
      const stream = await this.client.messages.create({
        model: this.model.id,
        max_tokens: this.model.maxOutputTokens,
        messages: toAnthropicMessages(messages),
        tools: toAnthropicTools(tools),
        stream: true,
      });

      const toolCallIds = new Map<number, string>();

      for await (const event of stream) {
        if (event.type === "content_block_start" && event.content_block.type === "tool_use") {
          toolCallIds.set(event.index, event.content_block.id);
          yield createToolStartDelta(event.content_block);
          continue;
        }

        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          yield {
            type: "text",
            content: event.delta.text,
          };
          continue;
        }

        if (event.type === "content_block_delta" && event.delta.type === "input_json_delta") {
          const toolCallId = toolCallIds.get(event.index);
          if (toolCallId) {
            yield createToolInputDelta(toolCallId, event.delta.partial_json);
          }
          continue;
        }

        if (event.type === "content_block_stop") {
          const toolCallId = toolCallIds.get(event.index);
          if (toolCallId) {
            yield createToolEndDelta(toolCallId);
            toolCallIds.delete(event.index);
          }
        }
      }
    } catch (error: unknown) {
      yield {
        type: "error",
        content: error instanceof Error ? error.message : "Unknown Anthropic error",
      };
    }
  }

  public async countTokens(messages: Message[]): Promise<number> {
    const response = await this.client.messages.countTokens({
      model: this.model.id,
      messages: toAnthropicMessages(messages),
    });

    return response.input_tokens;
  }
}
