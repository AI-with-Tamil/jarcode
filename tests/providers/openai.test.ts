import { describe, expect, test } from "bun:test";

import { OpenAIProvider } from "../../src/providers/openai";
import type { Delta, Message } from "../../src/agent/types";
import type { ToolDefinition } from "../../src/tools/interface";

type MockChunk = {
  choices: Array<{
    delta: {
      content?: string | null;
      tool_calls?: Array<{
        id?: string;
        function?: {
          arguments?: string;
          name?: string;
        };
      }>;
    };
    finish_reason: "stop" | "tool_calls" | null;
  }>;
};

function createMockClient(chunks: MockChunk[]) {
  return {
    chat: {
      completions: {
        async create(_params: unknown): Promise<AsyncIterable<MockChunk>> {
          return toAsyncIterable(chunks);
        },
      },
    },
  };
}

function toAsyncIterable<T>(values: T[]): AsyncIterable<T> {
  return {
    async *[Symbol.asyncIterator]() {
      for (const value of values) {
        yield value;
      }
    },
  };
}

describe("OpenAIProvider", () => {
  test("streams text deltas", async () => {
    const provider = new OpenAIProvider({
      apiKey: "test",
      client: createMockClient([
        {
          choices: [
            {
              delta: { content: "Hello" },
              finish_reason: "stop",
            },
          ],
        },
      ]),
    });

    const deltas = await collectDeltas(provider, [{ role: "user", content: "hi" }], []);

    expect(deltas).toEqual([
      {
        type: "text",
        content: "Hello",
      },
    ]);
  });

  test("streams tool call deltas", async () => {
    const provider = new OpenAIProvider({
      apiKey: "test",
      client: createMockClient([
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  {
                    id: "call-1",
                    function: {
                      name: "read_file",
                      arguments: "{\"path\":\"README.md\"}",
                    },
                  },
                ],
              },
              finish_reason: "tool_calls",
            },
          ],
        },
      ]),
    });

    const deltas = await collectDeltas(provider, [{ role: "user", content: "go" }], []);

    expect(deltas).toEqual([
      {
        type: "tool_call_start",
        toolCall: {
          id: "call-1",
          name: "read_file",
        },
      },
      {
        type: "tool_call_delta",
        toolCall: {
          id: "call-1",
          arguments: "{\"path\":\"README.md\"}",
        },
      },
      {
        type: "tool_call_end",
        toolCall: {
          id: "call-1",
        },
      },
    ]);
  });

  test("estimates token counts heuristically", async () => {
    const provider = new OpenAIProvider({
      apiKey: "test",
      client: createMockClient([]),
    });

    const count = await provider.countTokens([
      { role: "user", content: "12345678" },
    ]);

    expect(count).toBe(2);
  });
});

async function collectDeltas(
  provider: OpenAIProvider,
  messages: Message[],
  tools: ToolDefinition[],
): Promise<Delta[]> {
  const deltas: Delta[] = [];

  for await (const delta of provider.chat(messages, tools)) {
    deltas.push(delta);
  }

  return deltas;
}
