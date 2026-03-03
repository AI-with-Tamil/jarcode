import chalk from "chalk";
import type { Writable } from "node:stream";

import {
  promptForCommandApproval,
  promptForDiffApproval,
  promptForText,
} from "./prompt";
import type {
  SessionContext,
  SessionState,
  ToolEventInput,
  UiSession,
} from "./session";
import { createTranscript } from "./transcript";

/** Creates the plain line-oriented UI used outside the full terminal runtime. */
export function createLineUiSession(context: SessionContext): UiSession {
  const transcript = createTranscript();
  const stdout = (context.stdout ?? process.stdout) as Writable;
  const stderr = process.stderr as Writable;
  let hasActiveAssistant = false;
  let toolCallsUsed = 0;

  return {
    appendError(text: string) {
      transcript.addError(text);
      stderr.write(`${chalk.red(text)}\n`);
    },
    appendInfo(text: string) {
      transcript.addInfo(text);
      stdout.write(`${chalk.cyan(text)}\n`);
    },
    appendToolEvent(event: ToolEventInput) {
      transcript.upsertTool(
        event.id,
        event.name,
        event.summary.length === 0 ? "…" : event.summary,
        event.state,
      );
      stdout.write(
        `${chalk.green(`⟡ ${event.name}  ${event.summary.length === 0 ? "…" : event.summary}  ${event.state}`)}\n`,
      );
    },
    appendToolResult(toolName: string, resultText: string, isError: boolean) {
      const message = `${toolName} result:\n${resultText}`;
      if (isError) {
        this.appendError(message);
        return;
      }

      this.appendInfo(message);
    },
    appendUserMessage(text: string) {
      transcript.addUser(text);
      stdout.write(`${chalk.bold(`> ${text}`)}\n`);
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
      stdout.write("\n");
    },
    async readInput() {
      if (!context.interactive) {
        return null;
      }

      return promptForText("jarcode> ");
    },
    async requestCommandApproval(message: string, command: string) {
      transcript.addApproval(`approval:command:${Date.now()}`, message, command);
      return promptForCommandApproval(message, command);
    },
    async requestDiffApproval(message: string, diffText: string) {
      transcript.addApproval(`approval:diff:${Date.now()}`, message, diffText);
      return promptForDiffApproval(message, diffText);
    },
    setTurnState(state: SessionState) {
      if (context.oneShot) {
        return;
      }

      stdout.write(
        `${chalk.dim(`${context.model}  ${toolCallsUsed}/${context.maxTurns} turns  ${formatState(state)}`)}\n`,
      );
    },
    async start() {
      if (context.oneShot) {
        return;
      }

      stdout.write(
        `${chalk.dim(`${context.cwd}  ${context.provider}/${context.model}  ${context.approvalMode}`)}\n`,
      );
    },
    async stop() {
      return;
    },
    streamAssistantText(text: string) {
      this.beginAssistantMessage();
      transcript.updateAssistant(text);
      stdout.write(text);
    },
    toolCallUsed() {
      toolCallsUsed += 1;
    },
  };
}

function formatState(state: SessionState): string {
  return state === "waiting_for_approval" ? "approval" : state;
}
