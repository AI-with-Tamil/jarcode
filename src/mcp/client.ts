import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

import type { McpServerConfig } from "../config/types";
import type { McpTransportKind } from "./transports";

export type McpContentBlock = Record<string, unknown> & { type: string };

export type McpListedTool = {
  description?: string;
  inputSchema: Record<string, unknown>;
  name: string;
};

export type McpCallResult = {
  blocks: McpContentBlock[];
  isError: boolean;
  raw: unknown;
  structuredContent?: Record<string, unknown>;
};

export type McpClientSession = {
  callTool: (
    name: string,
    args: Record<string, unknown>,
  ) => Promise<McpCallResult>;
  close: () => Promise<void>;
  listTools: () => Promise<McpListedTool[]>;
};

export type CreateMcpClientOptions = {
  kind: McpTransportKind;
  serverConfig: McpServerConfig;
  serverName: string;
  transport: Transport;
};

/** Connects an MCP client and exposes a narrow session API for Jarcode. */
export async function createMcpClientSession(
  options: CreateMcpClientOptions,
): Promise<McpClientSession> {
  const client = new Client({
    name: `jarcode-mcp-${options.serverName}`,
    version: "0.1.0",
  });

  await client.connect(options.transport);

  return {
    callTool: async (
      name: string,
      args: Record<string, unknown>,
    ): Promise<McpCallResult> => {
      const result = await client.callTool({ name, arguments: args });
      return toMcpCallResult(result);
    },
    close: async (): Promise<void> => {
      if (options.kind === "https" && hasTerminateSession(options.transport)) {
        try {
          await options.transport.terminateSession();
        } catch {
          // Ignore best-effort session termination failures during shutdown.
        }
      }

      await client.close();
    },
    listTools: async (): Promise<McpListedTool[]> => {
      const result = await client.listTools();
      return result.tools.map((tool) => ({
        description: tool.description,
        inputSchema: tool.inputSchema,
        name: tool.name,
      }));
    },
  };
}

function toMcpCallResult(result: unknown): McpCallResult {
  if (!isRecord(result)) {
    return { blocks: [], isError: true, raw: result };
  }

  const blocks = Array.isArray(result.content)
    ? result.content.flatMap(toContentBlock)
    : [];
  const structuredContent = isRecord(result.structuredContent)
    ? result.structuredContent
    : undefined;

  return {
    blocks,
    isError: result.isError === true,
    raw: result,
    structuredContent,
  };
}

function toContentBlock(value: unknown): McpContentBlock[] {
  if (!isRecord(value)) {
    return [{ type: "unknown", value }];
  }

  if (typeof value.type === "string") {
    return [value as McpContentBlock];
  }

  return [{ type: "unknown", ...value }];
}

function hasTerminateSession(
  transport: Transport,
): transport is Transport & { terminateSession: () => Promise<void> } {
  return "terminateSession" in transport;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
