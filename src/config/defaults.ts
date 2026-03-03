import type { McpServerConfig, ResolvedConfig } from "./types";

const DEFAULT_IGNORE = ["node_modules", "dist", ".git", "*.lock"];
const DEFAULT_PROVIDER = "gemini";
const DEFAULT_MODEL = "gemini-2.5-flash";
const DEFAULT_MAX_TURNS = 25;

function cloneApiKeys(source: ResolvedConfig["apiKeys"]): ResolvedConfig["apiKeys"] {
  return {
    anthropic: source.anthropic,
    openai: source.openai,
    gemini: source.gemini,
  };
}

function cloneMcpServers(
  source: Record<string, McpServerConfig>,
): Record<string, McpServerConfig> {
  return Object.fromEntries(
    Object.entries(source).map(([name, serverConfig]) => [
      name,
      {
        command: serverConfig.command,
        args: serverConfig.args ? [...serverConfig.args] : undefined,
        env: serverConfig.env ? { ...serverConfig.env } : undefined,
        transport: serverConfig.transport,
        url: serverConfig.url,
      },
    ]),
  );
}

/** Returns the default resolved config values for Jarcode. */
export function getDefaultConfig(): ResolvedConfig {
  return {
    provider: DEFAULT_PROVIDER,
    model: DEFAULT_MODEL,
    apiKeys: cloneApiKeys({}),
    maxTurns: DEFAULT_MAX_TURNS,
    ignore: [...DEFAULT_IGNORE],
    systemPrompt: undefined,
    mcpServers: cloneMcpServers({}),
  };
}
