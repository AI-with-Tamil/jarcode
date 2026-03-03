import type { Readable, Writable } from "node:stream";

import { createLineUiSession } from "./line-session";
import { createTerminalUiSession } from "./terminal-session";

export type SessionState =
  | "idle"
  | "thinking"
  | "streaming"
  | "executing_tool"
  | "waiting_for_approval"
  | "complete";

export type ToolEventInput = {
  id: string;
  name: string;
  state: "running" | "waiting" | "done" | "denied" | "failed" | "cancelled";
  summary: string;
};

export type SessionContext = {
  approvalMode: "SAFE" | "YOLO";
  cwd: string;
  interactive: boolean;
  maxTurns: number;
  mcpCount: number;
  mcpSummary?: string;
  model: string;
  oneShot: boolean;
  provider: string;
  stdin?: Readable;
  stdout?: Writable;
};

export type UiSession = {
  appendError(text: string): void;
  appendInfo(text: string): void;
  appendToolEvent(event: ToolEventInput): void;
  appendToolResult(toolName: string, resultText: string, isError: boolean): void;
  appendUserMessage(text: string): void;
  beginAssistantMessage(): void;
  finishAssistantMessage(): void;
  readInput(): Promise<string | null>;
  requestCommandApproval(message: string, command: string): Promise<boolean>;
  requestDiffApproval(message: string, diffText: string): Promise<boolean>;
  setTurnState(state: SessionState): void;
  start(): Promise<void>;
  stop(): Promise<void>;
  streamAssistantText(text: string): void;
  toolCallUsed(): void;
};

export { createLineUiSession, createTerminalUiSession };
