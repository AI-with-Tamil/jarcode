import chalk from "chalk";
import { basename } from "node:path";

import type { SessionContext, SessionState } from "./session";
import { formatTranscriptBlock, type TranscriptBlock } from "./transcript";

export type ComposerMode = "approval" | "prompt";

/** Builds the header, body, and composer lines for the terminal session. */
export function buildTerminalFrame(context: {
  blocks: TranscriptBlock[];
  composerBuffer: string;
  composerMode: ComposerMode;
  maxTurns: number;
  session: SessionContext;
  scrollOffset: number;
  state: SessionState;
  toolCallsUsed: number;
}): {
  bodyLines: string[];
  bodyOffset: number;
  infoText: string;
  inputText: string;
  statusLines: string[];
  titleLines: string[];
} {
  return {
    bodyLines: context.blocks.length === 0
      ? renderStartBody(context.session)
      : renderBlocks(context.blocks),
    bodyOffset: context.scrollOffset,
    infoText: renderInfoBand(context),
    inputText: renderInputText({
      buffer: context.composerBuffer,
      mode: context.composerMode,
    }),
    statusLines: renderStatusLine(context),
    titleLines: [
      chalk.bold.white("Cli: ") + chalk.bold.cyan("jarcode"),
      "",
    ],
  };
}

function renderInfoBand(context: {
  blocks: TranscriptBlock[];
  maxTurns: number;
  session: SessionContext;
  state: SessionState;
  toolCallsUsed: number;
}): string {
  const tools = context.session.mcpCount === 0
    ? "built-in"
    : `${context.session.mcpCount} mcp + built-in`;
  return chalk.dim(
    `Jarcode: Model: ${context.session.model}, Tools: ${tools}, others: ${formatState(context.state)}`,
  );
}

function renderStartBody(context: SessionContext): string[] {
  return [
    chalk.bold.cyan("  Jarcode"),
    "",
    chalk.dim(`  provider  ${context.provider}`),
    chalk.dim(`  model     ${context.model}`),
    "",
    chalk.dim("  Type a prompt in the input box below."),
  ];
}

function renderBlocks(blocks: TranscriptBlock[]): string[] {
  return blocks.flatMap((block, index) => {
    const lines = formatTranscriptBlock(block)
      .split("\n")
      .map((line, lineIndex) => styleBlockLine(line, block.kind, lineIndex));

    if (index === blocks.length - 1) {
      return lines;
    }

    return [...lines, chalk.dim("│")];
  });
}

function styleBlockLine(
  line: string,
  kind: TranscriptBlock["kind"],
  lineIndex: number,
): string {
  if (kind === "user") {
    return lineIndex === 0
      ? `${chalk.bold.cyan("›")} ${chalk.bold.white(line.replace(/^>\s*/, ""))}`
      : `  ${chalk.bold.white(line)}`;
  }

  if (kind === "tool") {
    return `${chalk.green("├")} ${chalk.green(line)}`;
  }

  if (kind === "error") {
    return `${chalk.red("!")} ${chalk.red(line)}`;
  }

  if (kind === "info") {
    return `${chalk.cyan("•")} ${chalk.cyan(line)}`;
  }

  if (kind === "approval") {
    return `${chalk.yellow("◇")} ${chalk.yellow(line)}`;
  }

  return `${chalk.dim("│")} ${line}`;
}

function renderInputText(context: {
  buffer: string;
  mode: ComposerMode;
}): string {
  const label = context.mode === "approval" ? "approve" : "jarcode";
  return `${chalk.bold.yellow(label)} ${chalk.dim("›")} ${chalk.white(context.buffer)}${chalk.yellow("█")}`;
}

function renderStatusLine(context: {
  maxTurns: number;
  session: SessionContext;
  scrollOffset: number;
  state: SessionState;
  toolCallsUsed: number;
}): string[] {
  const directory = basename(context.session.cwd);
  const scroll = context.scrollOffset > 0 ? `  scroll:${context.scrollOffset}` : "";
  return [
    chalk.dim(
      `${directory}  [${context.session.approvalMode}]  [${context.toolCallsUsed}/${context.maxTurns}]${scroll}`,
    ),
  ];
}

function formatState(state: SessionState): string {
  if (state === "waiting_for_approval") {
    return "approval";
  }

  if (state === "executing_tool") {
    return "tool";
  }

  return state;
}
