import type { McpServerConfig } from "../config/types";
import type { Tool } from "../tools/interface";
import type { McpConnection } from "./types";
import { createMcpClientSession, type McpClientSession } from "./client";
import { adaptMcpTools } from "./tool-adapter";
import { createMcpTransport, type McpTransportHandle } from "./transports";

type McpRuntimeConnection = {
  close: () => Promise<void>;
};

export type McpWarning = {
  message: string;
  serverName: string;
};

export type McpManager = {
  close: () => Promise<void>;
  connections: McpConnection[];
  tools: Tool[];
  warnings: McpWarning[];
};

export type InitializeMcpManagerOptions = {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  serverConfigs: Record<string, McpServerConfig>;
  createClientSession?: (
    options: CreateClientSessionOptions,
  ) => Promise<McpClientSession>;
  createTransport?: (
    name: string,
    config: McpServerConfig,
    options: { cwd: string; env?: NodeJS.ProcessEnv },
  ) => McpTransportHandle;
};

type CreateClientSessionOptions = {
  serverConfig: McpServerConfig;
  serverName: string;
  transportHandle: McpTransportHandle;
};

/** Connects configured MCP servers and exposes their adapted tools. */
export async function initializeMcpManager(
  options: InitializeMcpManagerOptions,
): Promise<McpManager> {
  const connections: McpConnection[] = [];
  const runtimes: McpRuntimeConnection[] = [];
  const tools: Tool[] = [];
  const warnings: McpWarning[] = [];

  for (const [serverName, serverConfig] of Object.entries(options.serverConfigs)) {
    try {
      const transportHandle = (options.createTransport ?? createMcpTransport)(
        serverName,
        serverConfig,
        {
          cwd: options.cwd,
          env: options.env,
        },
      );
      const session = await (
        options.createClientSession ?? defaultCreateClientSession
      )({
        serverConfig,
        serverName,
        transportHandle,
      });
      const discoveredTools = await session.listTools();

      connections.push({
        name: serverName,
        serverConfig,
        status: "connected",
      });
      runtimes.push({ close: session.close });
      tools.push(...adaptMcpTools(serverName, session, discoveredTools));
    } catch (error: unknown) {
      connections.push({
        name: serverName,
        serverConfig,
        status: "error",
      });
      warnings.push({
        message: error instanceof Error ? error.message : "Unknown MCP error",
        serverName,
      });
    }
  }

  return {
    close: async (): Promise<void> => {
      for (const runtime of runtimes) {
        try {
          await runtime.close();
        } catch {
          // Best-effort shutdown to avoid masking the main CLI flow.
        }
      }
    },
    connections,
    tools,
    warnings,
  };
}

async function defaultCreateClientSession(
  options: CreateClientSessionOptions,
): Promise<McpClientSession> {
  return createMcpClientSession({
    kind: options.transportHandle.kind,
    serverConfig: options.serverConfig,
    serverName: options.serverName,
    transport: options.transportHandle.transport,
  });
}
