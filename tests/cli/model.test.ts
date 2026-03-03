import { describe, expect, test } from "bun:test";

import { switchModel } from "../../src/cli/commands/model";

describe("switchModel", () => {
  test("updates the active model in config", () => {
    const result = switchModel(
      {
        provider: "anthropic",
        model: "claude-3-5-sonnet-latest",
        apiKeys: { anthropic: "test" },
        maxTurns: 25,
        ignore: [],
        mcpServers: {},
      },
      "claude-3-7-sonnet-latest",
    );

    expect(result.config.model).toBe("claude-3-7-sonnet-latest");
    expect(result.provider.model.id).toBe("claude-3-7-sonnet-latest");
  });
});
