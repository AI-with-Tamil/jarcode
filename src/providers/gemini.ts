import {
  FunctionCallingConfigMode,
  GoogleGenAI,
} from "@google/genai";
import type {
  Content,
  FunctionDeclaration,
  Models,
} from "@google/genai";

import type { Delta, Message, ModelConfig } from "../agent/types";
import type { ToolDefinition } from "../tools/interface";
import type { LLMProvider } from "./interface";

type GeminiContent = Content;
type GeminiModelLike = Pick<Models, "countTokens" | "generateContentStream">;

type GeminiProviderOptions = {
  apiKey: string;
  maxContextTokens?: number;
  maxOutputTokens?: number;
  client?: GeminiModelLike;
  modelId?: string;
};

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

function toGeminiTools(tools: ToolDefinition[]): Array<{ functionDeclarations: FunctionDeclaration[] }> {
  return [
    {
      functionDeclarations: tools.map((tool) => ({
        description: tool.description,
        name: tool.name,
        parametersJsonSchema: tool.inputSchema,
      })),
    },
  ];
}

/** Gemini-backed provider implementation for the shared LLM contract. */
export class GeminiProvider implements LLMProvider {
  public readonly model: ModelConfig;

  private readonly client: GeminiModelLike;
  private readonly toolCallNames = new Map<string, string>();

  public constructor(options: GeminiProviderOptions) {
    this.client =
      options.client ??
      new GoogleGenAI({ apiKey: options.apiKey }).models;
    this.model = {
      id: options.modelId ?? DEFAULT_GEMINI_MODEL,
      provider: "gemini",
      maxContextTokens: options.maxContextTokens ?? 1_000_000,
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
      const stream = await this.client.generateContentStream({
        config: tools.length === 0
          ? undefined
          : {
              toolConfig: {
                functionCallingConfig: {
                  mode: FunctionCallingConfigMode.AUTO,
                },
              },
              tools: toGeminiTools(tools),
            },
        contents: this.toGeminiContents(messages),
        model: this.model.id,
      });

      let toolCallSequence = 0;

      for await (const chunk of stream) {
        const text = chunk.text ?? "";
        if (text.length > 0) {
          yield {
            type: "text",
            content: text,
          };
        }

        const functionCalls = chunk.functionCalls ?? [];
        for (const functionCall of functionCalls) {
          if (!functionCall.name) {
            continue;
          }

          toolCallSequence += 1;
          const toolCallId = `gemini-tool-${toolCallSequence}`;
          this.toolCallNames.set(toolCallId, functionCall.name);
          yield {
            type: "tool_call_start",
            toolCall: {
              id: toolCallId,
              name: functionCall.name,
            },
          };
          yield {
            type: "tool_call_delta",
            toolCall: {
              id: toolCallId,
              arguments: JSON.stringify(normalizeFunctionArgs(functionCall.args)),
            },
          };
          yield {
            type: "tool_call_end",
            toolCall: {
              id: toolCallId,
            },
          };
        }
      }
    } catch (error: unknown) {
      yield {
        type: "error",
        content: error instanceof Error ? error.message : "Unknown Gemini error",
      };
    }
  }

  public async countTokens(messages: Message[]): Promise<number> {
    const response = await this.client.countTokens({
      contents: this.toGeminiContents(messages),
      model: this.model.id,
    });

    return response.totalTokens ?? 0;
  }

  private toGeminiContents(messages: Message[]): GeminiContent[] {
    return messages.map((message) => {
      if (message.role === "assistant") {
        return {
          role: "model",
          parts: [{ text: message.content }],
        };
      }

      if (message.role === "tool") {
        if (!message.toolCallId) {
          throw new Error("Tool messages require a toolCallId");
        }

        return {
          role: "user",
          parts: [
            {
              functionResponse: {
                name: this.toolCallNames.get(message.toolCallId) ?? message.toolCallId,
                response: { content: message.content },
              },
            },
          ],
        };
      }

      return {
        role: "user",
        parts: [{ text: message.content }],
      };
    });
  }
}

function normalizeFunctionArgs(value: object | undefined): object {
  return value ?? {};
}
