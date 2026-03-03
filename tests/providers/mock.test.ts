import { describe, expect, test } from "bun:test";

import { MockProvider } from "../../src/providers/mock";
import type { Message } from "../../src/agent/types";

describe("MockProvider", () => {
  test("returns help text for unknown prompts", async () => {
    const provider = new MockProvider();
    const deltas: string[] = [];

    for await (const delta of provider.chat(
      [{ role: "user", content: "hello" }] satisfies Message[],
      [],
    )) {
      if (delta.type === "text" && delta.content) {
        deltas.push(delta.content);
      }
    }

    expect(deltas.join("")).toContain("Demo mode is active.");
  });

  test("emits a tool call for demo read prompts", async () => {
    const provider = new MockProvider();
    const deltas = [];

    for await (const delta of provider.chat(
      [{ role: "user", content: "demo read README.md" }] satisfies Message[],
      [],
    )) {
      deltas.push(delta);
    }

    expect(deltas[0]).toEqual({
      type: "tool_call_start",
      toolCall: {
        id: "demo-read",
        name: "read_file",
      },
    });
  });
});
