import { describe, expect, test } from "bun:test";

import { createProvider } from "../../src/providers/registry";

describe("createProvider", () => {
  test("falls back to a Gemini model when provider switches off the default Anthropic model", () => {
    const provider = createProvider({
      apiKeys: { gemini: "test-key" },
      ignore: [],
      maxTurns: 25,
      mcpServers: {},
      model: "claude-sonnet-4-20250514",
      provider: "gemini",
      systemPrompt: undefined,
    });

    expect(provider.model.provider).toBe("gemini");
    expect(provider.model.id).toBe("gemini-2.5-flash");
  });
});
