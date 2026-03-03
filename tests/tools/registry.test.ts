import { describe, expect, test } from "bun:test";

import { getBuiltInTools } from "../../src/tools/registry";

describe("getBuiltInTools", () => {
  test("uses injected approval handlers when provided", async () => {
    let commandApprovalUsed = false;
    let diffApprovalUsed = false;
    const tools = getBuiltInTools({
      approveCommand: async () => {
        commandApprovalUsed = true;
        return false;
      },
      approveDiff: async () => {
        diffApprovalUsed = true;
        return false;
      },
      cwd: process.cwd(),
      verbose: false,
      yolo: false,
    });

    const runCommand = tools.find((tool) => tool.definition.name === "run_command");
    const writeFile = tools.find((tool) => tool.definition.name === "write_file");

    await runCommand?.execute({ command: "printf hello" });
    await writeFile?.execute({ path: "demo.txt", content: "hello" });

    expect(commandApprovalUsed).toBe(true);
    expect(diffApprovalUsed).toBe(true);
  });
});
