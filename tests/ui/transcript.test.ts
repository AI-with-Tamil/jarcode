import { describe, expect, test } from "bun:test";

import { createTranscript, formatTranscriptBlock } from "../../src/ui/transcript";

describe("transcript", () => {
  test("keeps one active assistant block while streaming", () => {
    const transcript = createTranscript();

    transcript.beginAssistant();
    transcript.updateAssistant("Hello");
    transcript.updateAssistant(" world");
    transcript.finishAssistant();

    expect(transcript.blocks).toHaveLength(1);
    expect(formatTranscriptBlock(transcript.blocks[0]!)).toBe("Hello world");
  });

  test("updates a tool block in place across phases", () => {
    const transcript = createTranscript();

    transcript.upsertTool("1", "read_file", "…", "running");
    transcript.upsertTool("1", "read_file", "src/main.ts", "done");

    expect(transcript.blocks).toHaveLength(1);
    expect(formatTranscriptBlock(transcript.blocks[0]!)).toBe(
      "⟡ read_file  src/main.ts  done",
    );
  });

  test("stores approvals as titled blocks", () => {
    const transcript = createTranscript();

    transcript.addApproval("approval:1", "Run command", "bun test");

    expect(transcript.blocks).toHaveLength(1);
    expect(formatTranscriptBlock(transcript.blocks[0]!)).toBe(
      "Run command\nbun test",
    );
  });
});
