export type UserConfig = {
  provider: string;
  model: string;
  apiKeys: {
    anthropic?: string;
    openai?: string;
    gemini?: string;
  };
  maxTurns: number;
};

export type McpServerConfig = {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  transport?: "stdio" | "https" | "sse";
  url?: string;
};

export type ProjectConfig = {
  ignore: string[];
  systemPrompt?: string;
  mcpServers: Record<string, McpServerConfig>;
};

export type ResolvedConfig = {
  provider: string;
  model: string;
  apiKeys: {
    anthropic?: string;
    openai?: string;
    gemini?: string;
  };
  maxTurns: number;
  ignore: string[];
  systemPrompt?: string;
  mcpServers: Record<string, McpServerConfig>;
};
