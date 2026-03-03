import type { Delta, Message, ModelConfig } from "../agent/types";
import type { ToolDefinition } from "../tools/interface";

export interface LLMProvider {
  chat(messages: Message[], tools: ToolDefinition[]): AsyncGenerator<Delta>;
  countTokens(messages: Message[]): Promise<number>;
  model: ModelConfig;
}
