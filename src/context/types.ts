import type { Message } from "../agent/types";

export type ContextWindow = {
  messages: Message[];
  systemPrompt: string;
  totalTokens: number;
  maxTokens: number;
};
