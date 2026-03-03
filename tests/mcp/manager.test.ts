import { describe, expect, test } from "bun:test";

import { initializeMcpManager } from "../../src/mcp";
import type { McpClientSession } from "../../src/mcp";

describe("initializeMcpManager", () => {
  test("collects tools from connected servers", async () => {
    let closeCalls = 0;
    const manager = await initializeMcpManager({
      cwd: process.cwd(),
      serverConfigs: {
        github: {
          command: "node",
          args: ["server.js"],
        },
      },
      createTransport: () => ({
        kind: "stdio",
        transport: {} as never,
      }),
      createClientSession: async () =>
        createSession({
          close: async () => {
            closeCalls += 1;
          },
          tools: [{ inputSchema: { type: "object" }, name: "search" }],
        }),
    });

    expect(manager.connections).toEqual([
      {
        name: "github",
        serverConfig: {
          command: "node",
          args: ["server.js"],
        },
        status: "connected",
      },
    ]);
    expect(manager.tools.map((tool) => tool.definition.name)).toEqual([
      "github__search",
    ]);

    await manager.close();
    expect(closeCalls).toBe(1);
  });

  test("warns and continues when a server fails", async () => {
    const manager = await initializeMcpManager({
      cwd: process.cwd(),
      serverConfigs: {
        broken: {
          command: "node",
          args: ["broken.js"],
        },
        working: {
          command: "node",
          args: ["working.js"],
        },
      },
      createTransport: (name) => ({
        kind: "stdio",
        transport: { name } as never,
      }),
      createClientSession: async ({ serverName }) => {
        if (serverName === "broken") {
          throw new Error("connect failed");
        }

        return createSession({
          tools: [{ inputSchema: { type: "object" }, name: "lookup" }],
        });
      },
    });

    expect(manager.connections.map((connection) => connection.status)).toEqual([
      "error",
      "connected",
    ]);
    expect(manager.tools.map((tool) => tool.definition.name)).toEqual([
      "working__lookup",
    ]);
    expect(manager.warnings).toEqual([
      {
        message: "connect failed",
        serverName: "broken",
      },
    ]);
  });
});

function createSession(options: {
  close?: () => Promise<void>;
  tools: Array<{ inputSchema: Record<string, unknown>; name: string }>;
}): McpClientSession {
  return {
    callTool: async () => ({
      blocks: [{ type: "text", text: "ok" }],
      isError: false,
      raw: { ok: true },
    }),
    close: options.close ?? (async () => undefined),
    listTools: async () => options.tools,
  };
}
