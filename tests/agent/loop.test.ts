import { describe, expect, test } from "bun:test";

import { runAgentTurn } from "../../src/agent";
import type { Delta, Message, ModelConfig } from "../../src/agent/types";
import type { LLMProvider } from "../../src/providers/interface";
import type { Tool, ToolDefinition, ToolResult } from "../../src/tools/interface";

class MockProvider implements LLMProvider {
  public readonly model: ModelConfig = {
    id: "mock",
    provider: "anthropic",
    maxContextTokens: 1000,
    maxOutputTokens: 1000,
    supportsStreaming: true,
    supportsToolUse: true,
  };

  public constructor(private readonly scripts: Delta[][]) {}

  public async *chat(
    _messages: Message[],
    _tools: ToolDefinition[],
  ): AsyncGenerator<Delta> {
    const next = this.scripts.shift() ?? [];
    for (const delta of next) {
      yield delta;
    }
  }

  public async countTokens(_messages: Message[]): Promise<number> {
    return 0;
  }
}

function createTool(
  name: string,
  execute: (input: unknown) => Promise<ToolResult>,
): Tool {
  return {
    definition: {
      name,
      description: name,
      inputSchema: { properties: {} },
    },
    execute,
  };
}

describe("runAgentTurn", () => {
  test("returns a plain assistant response", async () => {
    const provider = new MockProvider([[{ type: "text", content: "Hello" }]]);

    const result = await runAgentTurn({
      maxToolCalls: 2,
      messages: [{ role: "user", content: "hi" }],
      provider,
      tools: [],
    });

    expect(result.messages.at(-1)?.content).toBe("Hello");
  });

  test("executes a tool call and feeds the result back into the conversation", async () => {
    const provider = new MockProvider([
      [
        { type: "tool_call_start", toolCall: { id: "1", name: "echo" } },
        { type: "tool_call_delta", toolCall: { id: "1", arguments: "{\"value\":\"ok\"}" } },
        { type: "tool_call_end", toolCall: { id: "1" } },
      ],
      [{ type: "text", content: "Done" }],
    ]);

    const tool = createTool("echo", async (input: unknown) => ({
      content: JSON.stringify(input),
      isError: false,
    }));
    const result = await runAgentTurn({
      maxToolCalls: 2,
      messages: [{ role: "user", content: "go" }],
      provider,
      tools: [tool],
    });

    expect(result.messages.some((message) => message.role === "tool")).toBe(true);
    expect(result.messages.at(-1)?.content).toBe("Done");
  });

  test("returns a tool error when tool-call JSON is invalid", async () => {
    const provider = new MockProvider([
      [
        { type: "tool_call_start", toolCall: { id: "1", name: "echo" } },
        { type: "tool_call_delta", toolCall: { id: "1", arguments: "{bad" } },
        { type: "tool_call_end", toolCall: { id: "1" } },
      ],
      [{ type: "text", content: "Recovered" }],
    ]);

    const result = await runAgentTurn({
      maxToolCalls: 2,
      messages: [{ role: "user", content: "go" }],
      provider,
      tools: [],
    });

    const toolMessage = result.messages.find((message) => message.role === "tool");
    expect(toolMessage?.content).toContain("invalid JSON");
    expect(result.messages.at(-1)?.content).toBe("Recovered");
  });

  test("stops after reaching the max tool call limit", async () => {
    const provider = new MockProvider([
      [
        { type: "tool_call_start", toolCall: { id: "1", name: "echo" } },
        { type: "tool_call_delta", toolCall: { id: "1", arguments: "{\"value\":1}" } },
        { type: "tool_call_end", toolCall: { id: "1" } },
      ],
      [
        { type: "tool_call_start", toolCall: { id: "2", name: "echo" } },
        { type: "tool_call_delta", toolCall: { id: "2", arguments: "{\"value\":2}" } },
        { type: "tool_call_end", toolCall: { id: "2" } },
      ],
    ]);

    const tool = createTool("echo", async () => ({
      content: "ok",
      isError: false,
    }));
    const result = await runAgentTurn({
      maxToolCalls: 1,
      messages: [{ role: "user", content: "go" }],
      provider,
      tools: [tool],
    });

    expect(result.messages.at(-1)?.content).toContain("max tool call limit");
  });

  test("emits turn and tool lifecycle hooks for parsed tool calls", async () => {
    const provider = new MockProvider([
      [
        { type: "tool_call_start", toolCall: { id: "1", name: "echo" } },
        { type: "tool_call_delta", toolCall: { id: "1", arguments: "{\"value\":\"ok\"}" } },
        { type: "tool_call_end", toolCall: { id: "1" } },
      ],
      [{ type: "text", content: "Done" }],
    ]);
    const events: string[] = [];

    await runAgentTurn({
      hooks: {
        onToolCallReady: (toolCall) => {
          events.push(`ready:${toolCall.name}:${String(toolCall.arguments.value)}`);
        },
        onToolCallStart: (toolCall) => {
          events.push(`start:${toolCall.name}`);
        },
        onToolResult: (_toolCall, result) => {
          events.push(`result:${result.isError ? "error" : "ok"}`);
        },
        onTurnStateChange: (state) => {
          events.push(`state:${state}`);
        },
      },
      maxToolCalls: 2,
      messages: [{ role: "user", content: "go" }],
      provider,
      tools: [createTool("echo", async () => ({ content: "ok", isError: false }))],
    });

    expect(events).toEqual([
      "state:thinking",
      "start:echo",
      "state:executing_tool",
      "ready:echo:ok",
      "result:ok",
      "state:thinking",
      "state:streaming",
      "state:complete",
    ]);
  });
});
