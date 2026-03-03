import { describe, expect, test } from "bun:test";

import { adaptMcpTools, toNamespacedToolName } from "../../src/mcp";
import type { McpClientSession } from "../../src/mcp";

describe("adaptMcpTools", () => {
  test("namespaces tool names", () => {
    expect(toNamespacedToolName("github", "search")).toBe("github__search");
  });

  test("maps MCP tools into Jarcode tools", async () => {
    const session: McpClientSession = {
      callTool: async () => ({
        blocks: [{ type: "text", text: "done" }],
        isError: false,
        raw: { ok: true },
      }),
      close: async () => undefined,
      listTools: async () => [],
    };

    const [tool] = adaptMcpTools("github", session, [
      {
        description: "Search repos",
        inputSchema: { type: "object", properties: {} },
        name: "search",
      },
    ]);
    const result = await tool.execute({ query: "jarcode" });

    expect(tool.definition.name).toBe("github__search");
    expect(result).toEqual({
      content: "done",
      isError: false,
    });
  });

  test("returns tool errors for thrown MCP calls", async () => {
    const session: McpClientSession = {
      callTool: async () => {
        throw new Error("MCP exploded");
      },
      close: async () => undefined,
      listTools: async () => [],
    };

    const [tool] = adaptMcpTools("docs", session, [
      {
        inputSchema: { type: "object" },
        name: "lookup",
      },
    ]);
    const result = await tool.execute({ topic: "config" });

    expect(result.isError).toBe(true);
    expect(result.content).toContain("MCP exploded");
  });

  test("formats structured and resource results", async () => {
    const session: McpClientSession = {
      callTool: async () => ({
        blocks: [
          {
            type: "resource_link",
            name: "Spec",
            uri: "https://example.com/spec",
          },
        ],
        isError: false,
        raw: { ok: true },
        structuredContent: { answer: "42" },
      }),
      close: async () => undefined,
      listTools: async () => [],
    };

    const [tool] = adaptMcpTools("docs", session, [
      {
        inputSchema: { type: "object" },
        name: "lookup",
      },
    ]);
    const result = await tool.execute({ topic: "config" });

    expect(result.content).toContain("Spec: https://example.com/spec");
    expect(result.content).toContain('"answer": "42"');
  });
});
