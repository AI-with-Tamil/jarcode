import type { Readable, Writable } from "node:stream";

import { createScreenController } from "./screen";
import type {
  SessionContext,
  SessionState,
  ToolEventInput,
  UiSession,
} from "./session";
import {
  createTranscript,
} from "./transcript";
import { parseInputEvent } from "./input-event";
import { buildTerminalFrame, type ComposerMode } from "./terminal-view";
type PendingInput = {
  mode: ComposerMode;
  resolve: (value: string | null) => void;
};

type RawInput = Readable & {
  isTTY?: boolean;
  off(event: "data", listener: (chunk: Buffer | string) => void): RawInput;
  on(event: "data", listener: (chunk: Buffer | string) => void): RawInput;
  setEncoding(encoding: BufferEncoding): RawInput;
  setRawMode?: (mode: boolean) => void;
};

/** Creates the full-screen terminal UI runtime. */
export function createTerminalUiSession(context: SessionContext): UiSession {
  const transcript = createTranscript();
  const stdout = (context.stdout ?? process.stdout) as Writable;
  const stdin = (context.stdin ?? process.stdin) as RawInput;
  const screen = createScreenController(stdout);
  let currentState: SessionState = "idle";
  let composerBuffer = "";
  let hasActiveAssistant = false;
  let pendingInput: PendingInput | null = null;
  let scrollOffset = 0;
  let toolCallsUsed = 0;

  return {
    appendError(text: string) {
      transcript.addError(text);
      rerender();
    },
    appendInfo(text: string) {
      transcript.addInfo(text);
      rerender();
    },
    appendToolEvent(event: ToolEventInput) {
      transcript.upsertTool(
        event.id,
        event.name,
        event.summary.length === 0 ? "…" : event.summary,
        event.state,
      );
      rerender();
    },
    appendToolResult(toolName: string, resultText: string, isError: boolean) {
      const message = `${toolName} result:\n${resultText}`;
      if (isError) {
        transcript.addError(message);
      } else {
        transcript.addInfo(message);
      }
      rerender();
    },
    appendUserMessage(text: string) {
      transcript.addUser(text);
      composerBuffer = "";
      scrollOffset = 0;
      rerender();
    },
    beginAssistantMessage() {
      if (!hasActiveAssistant) {
        transcript.beginAssistant();
        hasActiveAssistant = true;
      }
    },
    finishAssistantMessage() {
      transcript.finishAssistant();
      hasActiveAssistant = false;
      rerender();
    },
    async readInput() {
      if (!context.interactive) {
        return null;
      }

      currentState = "idle";
      composerBuffer = "";
      rerender();
      return waitForInput("prompt");
    },
    async requestCommandApproval(message: string, command: string) {
      transcript.addApproval(`approval:command:${Date.now()}`, message, command);
      currentState = "waiting_for_approval";
      composerBuffer = "";
      rerender();
      const result = await waitForInput("approval");
      return isApproved(result);
    },
    async requestDiffApproval(message: string, diffText: string) {
      transcript.addApproval(`approval:diff:${Date.now()}`, message, diffText);
      currentState = "waiting_for_approval";
      composerBuffer = "";
      rerender();
      const result = await waitForInput("approval");
      return isApproved(result);
    },
    setTurnState(state: SessionState) {
      currentState = state;
      rerender();
    },
    async start() {
      stdin.setEncoding("utf8");
      stdin.setRawMode?.(true);
      stdin.on("data", handleInput);
      screen.start();
      rerender();
    },
    async stop() {
      stdin.off("data", handleInput);
      stdin.setRawMode?.(false);
      if (pendingInput) {
        pendingInput.resolve(null);
        pendingInput = null;
      }
      screen.stop();
    },
    streamAssistantText(text: string) {
      this.beginAssistantMessage();
      transcript.updateAssistant(text);
      rerender();
    },
    toolCallUsed() {
      toolCallsUsed += 1;
      rerender();
    },
  };

  function waitForInput(mode: ComposerMode): Promise<string | null> {
    return new Promise((resolve) => {
      pendingInput = { mode, resolve };
    });
  }

  function handleInput(chunk: Buffer | string): void {
    if (!pendingInput) {
      return;
    }

    const value = typeof chunk === "string" ? chunk : chunk.toString("utf8");
    const event = parseInputEvent(value);

    if (event.type === "interrupt") {
      pendingInput.resolve(null);
      pendingInput = null;
      return;
    }

    if (event.type === "submit") {
      const submitted = composerBuffer;
      composerBuffer = "";
      scrollOffset = 0;
      const next = pendingInput;
      pendingInput = null;
      rerender();
      next.resolve(submitted);
      return;
    }

    if (event.type === "backspace") {
      composerBuffer = composerBuffer.slice(0, -1);
      rerender();
      return;
    }

    if (event.type === "scroll") {
      scrollOffset = Math.max(0, scrollOffset + event.delta);
      rerender();
      return;
    }

    if (event.type === "ignored") {
      return;
    }

    if (pendingInput.mode === "approval" && !/^[a-zA-Z]$/.test(event.value)) {
      return;
    }

    composerBuffer = `${composerBuffer}${event.value}`;
    rerender();
  }

  function rerender(): void {
    screen.render(buildTerminalFrame({
      blocks: transcript.blocks,
      composerBuffer,
      composerMode: pendingInput?.mode ?? "prompt",
      maxTurns: context.maxTurns,
      session: context,
      scrollOffset,
      state: currentState,
      toolCallsUsed,
    }));
  }
}

function isApproved(value: string | null): boolean {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "a" || normalized === "approve" || normalized === "y" || normalized === "yes";
}
