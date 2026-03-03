import { describe, expect, test } from "bun:test";

import { createRunCommandTool } from "../../src/tools/run-command";
import { createToolRuntimeOptions } from "./helpers";

describe("run_command", () => {
  test("captures successful command output", async () => {
    const tool = createRunCommandTool(createToolRuntimeOptions(process.cwd()));

    const result = await tool.execute({ command: "printf hello" });

    expect(result.isError).toBe(false);
    expect(result.content).toContain("hello");
    expect(result.content).toContain("Exit Code: 0");
  });

  test("returns an error result for non-zero exit codes", async () => {
    const tool = createRunCommandTool(createToolRuntimeOptions(process.cwd()));

    const result = await tool.execute({ command: "printf error >&2; exit 3" });

    expect(result.isError).toBe(true);
    expect(result.content).toContain("Exit Code: 3");
    expect(result.content).toContain("error");
  });

  test("marks truncated output", async () => {
    const tool = createRunCommandTool(
      createToolRuntimeOptions(process.cwd(), { commandOutputLimit: 8 }),
    );

    const result = await tool.execute({ command: "printf 1234567890" });

    expect(result.content).toContain("Output was truncated.");
  });
});
