import { describe, expect, test } from "bun:test";

import { createApprovalHandlers } from "../../src/cli/session";

describe("createApprovalHandlers", () => {
  test("auto-denies destructive actions in non-interactive mode", async () => {
    const handlers = createApprovalHandlers(createUiStub(), {
      interactive: false,
      yolo: false,
    });

    expect(await handlers.approveCommand("Run?", "printf hi")).toBe(false);
    expect(await handlers.approveDiff("Apply?", "--- a")).toBe(false);
  });

  test("delegates approvals to the UI session in interactive mode", async () => {
    const approvals: string[] = [];
    const handlers = createApprovalHandlers(createUiStub({
      onCommandApproval: async () => {
        approvals.push("command");
        return true;
      },
      onDiffApproval: async () => {
        approvals.push("diff");
        return false;
      },
    }), {
      interactive: true,
      yolo: false,
    });

    expect(await handlers.approveCommand("Run?", "printf hi")).toBe(true);
    expect(await handlers.approveDiff("Apply?", "--- a")).toBe(false);
    expect(approvals).toEqual(["command", "diff"]);
  });
});

function createUiStub(overrides: {
  onCommandApproval?: () => Promise<boolean>;
  onDiffApproval?: () => Promise<boolean>;
} = {}) {
  return {
    appendError: () => undefined,
    appendInfo: () => undefined,
    appendToolEvent: () => undefined,
    appendToolResult: () => undefined,
    appendUserMessage: () => undefined,
    beginAssistantMessage: () => undefined,
    finishAssistantMessage: () => undefined,
    readInput: async () => null,
    requestCommandApproval: overrides.onCommandApproval ?? (async () => true),
    requestDiffApproval: overrides.onDiffApproval ?? (async () => true),
    setTurnState: () => undefined,
    start: async () => undefined,
    stop: async () => undefined,
    streamAssistantText: () => undefined,
    toolCallUsed: () => undefined,
  };
}
