export type ToolEventState =
  | "running"
  | "waiting"
  | "done"
  | "denied"
  | "failed"
  | "cancelled";

type UserBlock = {
  kind: "user";
  text: string;
};

type AssistantBlock = {
  kind: "assistant";
  text: string;
};

type ToolBlock = {
  kind: "tool";
  id: string;
  name: string;
  state: ToolEventState;
  summary: string;
};

type NoticeBlock = {
  kind: "error" | "info";
  text: string;
};

type ApprovalBlock = {
  kind: "approval";
  id: string;
  title: string;
  body: string;
};

export type TranscriptBlock =
  | ApprovalBlock
  | AssistantBlock
  | NoticeBlock
  | ToolBlock
  | UserBlock;

export type Transcript = {
  blocks: TranscriptBlock[];
  addApproval(id: string, title: string, body: string): void;
  addError(text: string): void;
  addInfo(text: string): void;
  addUser(text: string): void;
  beginAssistant(): void;
  finishAssistant(): void;
  updateAssistant(text: string): void;
  upsertTool(id: string, name: string, summary: string, state: ToolEventState): void;
};

/** Creates the mutable transcript for the UI runtime. */
export function createTranscript(): Transcript {
  const blocks: TranscriptBlock[] = [];
  let activeAssistantIndex: number | null = null;

  return {
    blocks,
    addApproval(id: string, title: string, body: string) {
      blocks.push({ body, id, kind: "approval", title });
    },
    addError(text: string) {
      blocks.push({ kind: "error", text });
    },
    addInfo(text: string) {
      blocks.push({ kind: "info", text });
    },
    addUser(text: string) {
      blocks.push({ kind: "user", text });
    },
    beginAssistant() {
      if (activeAssistantIndex !== null) {
        return;
      }

      blocks.push({ kind: "assistant", text: "" });
      activeAssistantIndex = blocks.length - 1;
    },
    finishAssistant() {
      activeAssistantIndex = null;
    },
    updateAssistant(text: string) {
      if (activeAssistantIndex === null) {
        this.beginAssistant();
      }

      const index = activeAssistantIndex;
      if (index === null) {
        return;
      }

      const current = blocks[index];
      if (!current || current.kind !== "assistant") {
        return;
      }

      blocks[index] = { kind: "assistant", text: `${current.text}${text}` };
    },
    upsertTool(id: string, name: string, summary: string, state: ToolEventState) {
      const next: ToolBlock = { id, kind: "tool", name, state, summary };
      const index = blocks.findIndex((block) => block.kind === "tool" && block.id === id);
      if (index === -1) {
        blocks.push(next);
        return;
      }

      blocks[index] = next;
    },
  };
}

/** Formats a transcript block for line-mode output. */
export function formatTranscriptBlock(block: TranscriptBlock): string {
  if (block.kind === "user") {
    return `> ${block.text}`;
  }

  if (block.kind === "assistant") {
    return block.text;
  }

  if (block.kind === "tool") {
    return `⟡ ${block.name}  ${block.summary}  ${block.state}`;
  }

  if (block.kind === "approval") {
    return `${block.title}\n${block.body}`;
  }

  return block.text;
}
