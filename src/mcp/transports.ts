import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

import type { McpServerConfig } from "../config/types";

export type McpTransportKind = "stdio" | "https" | "sse";

export type McpTransportHandle = {
  kind: McpTransportKind;
  transport: Transport;
};

export type CreateMcpTransportOptions = {
  cwd: string;
  env?: NodeJS.ProcessEnv;
};

/** Resolves the effective MCP transport kind for a server config. */
export function getMcpTransportKind(config: McpServerConfig): McpTransportKind {
  return config.transport ?? "stdio";
}

/** Creates the configured MCP transport for a single server. */
export function createMcpTransport(
  name: string,
  config: McpServerConfig,
  options: CreateMcpTransportOptions,
): McpTransportHandle {
  const kind = getMcpTransportKind(config);

  if (kind === "stdio") {
    return {
      kind,
      transport: new StdioClientTransport({
        command: requireString(config.command, `mcpServers.${name}.command`),
        args: requireStringArray(config.args, `mcpServers.${name}.args`),
        env: resolveTransportEnv(name, config.env, options.env),
        cwd: options.cwd,
      }),
    };
  }

  const url = parseServerUrl(name, config.url);
  if (kind === "https") {
    return {
      kind,
      transport: new StreamableHTTPClientTransport(url),
    };
  }

  return {
    kind,
    transport: new SSEClientTransport(url),
  };
}

function parseServerUrl(serverName: string, value: string | undefined): URL {
  if (!value) {
    throw new Error(`mcpServers.${serverName}.url is required`);
  }

  const url = new URL(value);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      `mcpServers.${serverName}.url must use http:// or https://`,
    );
  }

  return url;
}

function resolveTransportEnv(
  serverName: string,
  envConfig: Record<string, string> | undefined,
  processEnv: NodeJS.ProcessEnv | undefined,
): Record<string, string> | undefined {
  if (!envConfig) {
    return undefined;
  }

  const resolvedEntries = Object.entries(envConfig).map(([key, value]) => [
    key,
    resolveEnvValue(serverName, key, value, processEnv),
  ]);

  return Object.fromEntries(resolvedEntries);
}

function resolveEnvValue(
  serverName: string,
  key: string,
  value: string,
  processEnv: NodeJS.ProcessEnv | undefined,
): string {
  return value.replaceAll(/\$\{([A-Z0-9_]+)\}/g, (_match, variableName) => {
    const resolved = processEnv?.[variableName];
    if (resolved === undefined) {
      throw new Error(
        `mcpServers.${serverName}.env.${key} references missing environment variable ${variableName}`,
      );
    }

    return resolved;
  });
}

function requireString(value: string | undefined, fieldName: string): string {
  if (!value) {
    throw new Error(`${fieldName} is required`);
  }

  return value;
}

function requireStringArray(
  value: string[] | undefined,
  fieldName: string,
): string[] {
  if (!value) {
    throw new Error(`${fieldName} is required`);
  }

  return value;
}
