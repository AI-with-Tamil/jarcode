import { describe, expect, test } from "bun:test";

import type { ResolvedConfig } from "../../src/config/types";
import { runCli } from "../../src/cli/main";
import type { McpManager } from "../../src/mcp";
import type { LLMProvider } from "../../src/providers/interface";
import type { Tool } from "../../src/tools/interface";

const baseConfig: ResolvedConfig = {
  provider: "anthropic",
  model: "mock",
  apiKeys: {},
  maxTurns: 2,
  ignore: [],
  systemPrompt: undefined,
  mcpServers: {
    github: {
      command: "node",
      args: ["server.js"],
    },
  },
};

describe("runCli MCP startup", () => {
  test("merges MCP tools in one-shot mode and closes the manager", async () => {
    let closed = false;
    let receivedTools: Tool[] = [];
    let started = false;
    let stopped = false;

    const exitCode = await runCli(["node", "jarcode", "hello"], {
      createBuiltInTools: () => [createTool("read_file")],
      createCliSession: () => ({
        runInteractiveLoop: async () => undefined,
        runPromptTurn: async (options) => {
          receivedTools = options.tools;
          return options.messages;
        },
        ui: createUiStub({
          onStart: () => {
            started = true;
          },
          onStop: () => {
            stopped = true;
          },
        }),
      }),
      createMcpManager: async () => ({
        close: async () => {
          closed = true;
        },
        connections: [],
        tools: [createTool("github__search")],
        warnings: [],
      }),
      createProvider: () => createProviderStub(),
      resolveConfig: async () => ({ ok: true, value: baseConfig }),
      startRepl: async () => undefined,
    });

    expect(exitCode).toBe(0);
    expect(receivedTools.map((tool) => tool.definition.name)).toEqual([
      "read_file",
      "github__search",
    ]);
    expect(started).toBe(true);
    expect(stopped).toBe(true);
    expect(closed).toBe(true);
  });

  test("skips MCP initialization when --no-mcp is set", async () => {
    let called = false;

    const exitCode = await runCli(["node", "jarcode", "--no-mcp", "hello"], {
      createBuiltInTools: () => [createTool("read_file")],
      createCliSession: () => ({
        runInteractiveLoop: async () => undefined,
        runPromptTurn: async (options) => options.messages,
        ui: createUiStub(),
      }),
      createMcpManager: async () => {
        called = true;
        return createManagerStub();
      },
      createProvider: () => createProviderStub(),
      resolveConfig: async () => ({ ok: true, value: baseConfig }),
      startRepl: async () => undefined,
    });

    expect(exitCode).toBe(0);
    expect(called).toBe(false);
  });

  test("warns on MCP startup failures and still starts the REPL", async () => {
    const infos: string[] = [];
    let closed = false;
    let replStarted = false;

    const exitCode = await runCli(["node", "jarcode"], {
      createBuiltInTools: () => [createTool("read_file")],
      createCliSession: () => ({
        runInteractiveLoop: async () => undefined,
        runPromptTurn: async (options) => options.messages,
        ui: createUiStub({
          onInfo: (message) => {
            infos.push(message);
          },
        }),
      }),
      createMcpManager: async () => ({
        close: async () => {
          closed = true;
        },
        connections: [],
        tools: [],
        warnings: [{ message: "connect failed", serverName: "github" }],
      }),
      createProvider: () => createProviderStub(),
      resolveConfig: async () => ({ ok: true, value: baseConfig }),
      startRepl: async () => {
        replStarted = true;
      },
    });

    expect(exitCode).toBe(0);
    expect(infos).toContain("MCP warning (github): connect failed");
    expect(replStarted).toBe(true);
    expect(closed).toBe(true);
  });
});

function createTool(name: string): Tool {
  return {
    definition: {
      description: name,
      inputSchema: { type: "object" },
      name,
    },
    execute: async () => ({
      content: "ok",
      isError: false,
    }),
  };
}

function createProviderStub(): LLMProvider {
  return {
    chat: async function* () {},
    countTokens: async () => 0,
    model: {
      id: "mock",
      provider: "anthropic",
      maxContextTokens: 1000,
      maxOutputTokens: 1000,
      supportsStreaming: true,
      supportsToolUse: true,
    },
  };
}

function createManagerStub(): McpManager {
  return {
    close: async () => undefined,
    connections: [],
    tools: [],
    warnings: [],
  };
}

function createUiStub(overrides: {
  onInfo?: (message: string) => void;
  onStart?: () => void;
  onStop?: () => void;
} = {}) {
  return {
    appendError: () => undefined,
    appendInfo: (message: string) => {
      overrides.onInfo?.(message);
    },
    appendToolEvent: () => undefined,
    appendToolResult: () => undefined,
    appendUserMessage: () => undefined,
    beginAssistantMessage: () => undefined,
    finishAssistantMessage: () => undefined,
    readInput: async () => null,
    requestCommandApproval: async () => true,
    requestDiffApproval: async () => true,
    setTurnState: () => undefined,
    start: async () => {
      overrides.onStart?.();
    },
    stop: async () => {
      overrides.onStop?.();
    },
    streamAssistantText: () => undefined,
    toolCallUsed: () => undefined,
  };
}
