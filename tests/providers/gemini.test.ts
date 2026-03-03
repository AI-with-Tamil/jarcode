import { describe, expect, test } from "bun:test";

import { GeminiProvider } from "../../src/providers/gemini";
import type { Message } from "../../src/agent/types";
import type { ToolDefinition } from "../../src/tools/interface";

function createClient(chunks: Array<{ functionCalls?: Array<{ args?: object; name?: string }>; text?: string }>) {
  return {
    async countTokens(): Promise<{ totalTokens: number }> {
      return { totalTokens: 42 };
    },
    async generateContentStream(): Promise<
      AsyncGenerator<{ functionCalls?: Array<{ args?: object; name?: string }>; text?: string }>
    > {
      return toAsyncGenerator(chunks);
    },
  };
}

function toAsyncGenerator<T>(values: T[]): AsyncGenerator<T> {
  return (async function* generate() {
    for (const value of values) {
      yield value;
    }
  })();
}

describe("GeminiProvider", () => {
  test("streams incremental text chunks", async () => {
    const provider = new GeminiProvider({
      apiKey: "test",
      client: createClient([
        { functionCalls: [], text: "Hel" },
        { functionCalls: [], text: "lo" },
      ]),
    });

    const deltas = await collectDeltas(provider, [{ role: "user", content: "hi" }], []);

    expect(deltas).toEqual([
      { type: "text", content: "Hel" },
      { type: "text", content: "lo" },
    ]);
  });

  test("maps function calls to tool deltas", async () => {
    const provider = new GeminiProvider({
      apiKey: "test",
      client: createClient([
        {
          functionCalls: [{ name: "read_file", args: { path: "README.md" } }],
          text: "",
        },
      ]),
    });

    const deltas = await collectDeltas(provider, [{ role: "user", content: "go" }], []);

    expect(deltas[0]).toEqual({
      type: "tool_call_start",
      toolCall: {
        id: "gemini-tool-1",
        name: "read_file",
      },
    });
    expect(deltas[1]).toEqual({
      type: "tool_call_delta",
      toolCall: {
        id: "gemini-tool-1",
        arguments: "{\"path\":\"README.md\"}",
      },
    });
    expect(deltas[2]).toEqual({
      type: "tool_call_end",
      toolCall: {
        id: "gemini-tool-1",
      },
    });
  });

  test("uses the sdk token count result", async () => {
    const provider = new GeminiProvider({
      apiKey: "test",
      client: createClient([]),
    });

    expect(
      await provider.countTokens([{ role: "user", content: "hi" }]),
    ).toBe(42);
  });
});

async function collectDeltas(
  provider: GeminiProvider,
  messages: Message[],
  tools: ToolDefinition[],
) {
  const deltas = [];

  for await (const delta of provider.chat(messages, tools)) {
    deltas.push(delta);
  }

  return deltas;
}
