export type Message = {
  role: "user" | "assistant" | "tool";
  content: string;
  toolCallId?: string;
};

export type ToolCallDelta = {
  id: string;
  name?: string;
  arguments?: string;
};

export type Delta = {
  type:
    | "text"
    | "tool_call_start"
    | "tool_call_delta"
    | "tool_call_end"
    | "error";
  content?: string;
  toolCall?: ToolCallDelta;
};

export type ToolCall = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
};

export type ModelConfig = {
  id: string;
  provider: "anthropic" | "openai" | "gemini";
  maxContextTokens: number;
  maxOutputTokens: number;
  supportsStreaming: boolean;
  supportsToolUse: boolean;
};

export type AgentConfig = {
  maxTurns: number;
  yolo: boolean;
  verbose: boolean;
};
