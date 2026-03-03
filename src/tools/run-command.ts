import { spawn } from "node:child_process";
import { resolve } from "node:path";

import type { Tool } from "./interface";
import { createErrorResult, createSuccessResult } from "./result";
import type { ToolRuntimeOptions } from "./runtime";

type RunCommandInput = {
  command: string;
  cwd?: string;
};

type CommandExecution = {
  exitCode: number;
  stdout: string;
  stderr: string;
  truncated: boolean;
};

/** Creates the built-in run_command tool. */
export function createRunCommandTool(options: ToolRuntimeOptions): Tool {
  return {
    definition: {
      name: "run_command",
      description: "Run a shell command in the current workspace.",
      inputSchema: {
        properties: {
          command: { type: "string" },
          cwd: { type: "string" },
        },
        required: ["command"],
      },
    },
    execute: async (input: unknown) => executeRunCommand(options, input),
  };
}

async function executeRunCommand(
  options: ToolRuntimeOptions,
  input: unknown,
) {
  const parsed = parseRunCommandInput(input);
  if (!parsed.ok) {
    return createErrorResult(parsed.error);
  }

  const approved = options.yolo
    ? true
    : await options.approveCommand(
        `Run command: ${parsed.value.command}?`,
        parsed.value.command,
      );

  if (!approved) {
    return createErrorResult(`User denied run_command: ${parsed.value.command}`);
  }

  try {
    const cwd = parsed.value.cwd
      ? resolve(options.cwd, parsed.value.cwd)
      : options.cwd;
    const result = await runShellCommand(
      parsed.value.command,
      cwd,
      options.commandOutputLimit,
    );
    const content = formatCommandResult(parsed.value.command, cwd, result);

    return result.exitCode === 0
      ? createSuccessResult(content)
      : createErrorResult(content);
  } catch (error: unknown) {
    return createErrorResult(
      `Failed to run command "${parsed.value.command}": ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
}

function parseRunCommandInput(input: unknown):
  | { ok: true; value: RunCommandInput }
  | { ok: false; error: string } {
  if (!isRecord(input) || typeof input.command !== "string") {
    return { ok: false, error: "run_command requires a string command field" };
  }

  if (input.cwd !== undefined && typeof input.cwd !== "string") {
    return { ok: false, error: "cwd must be a string" };
  }

  return {
    ok: true,
    value: {
      command: input.command,
      cwd: input.cwd,
    },
  };
}

async function runShellCommand(
  command: string,
  cwd: string,
  outputLimit: number,
): Promise<CommandExecution> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, { cwd, shell: true });
    let stdout = "";
    let stderr = "";
    let truncated = false;

    child.stdout.on("data", (chunk: Buffer | string) => {
      stdout = appendOutput(stdout, chunk.toString(), outputLimit);
      truncated = truncated || stdout.length >= outputLimit;
    });

    child.stderr.on("data", (chunk: Buffer | string) => {
      stderr = appendOutput(stderr, chunk.toString(), outputLimit);
      truncated = truncated || stderr.length >= outputLimit;
    });

    child.on("error", reject);
    child.on("close", (exitCode) => {
      resolvePromise({
        exitCode: exitCode ?? 0,
        stdout,
        stderr,
        truncated,
      });
    });
  });
}

function appendOutput(current: string, next: string, limit: number): string {
  const combined = `${current}${next}`;
  if (combined.length <= limit) {
    return combined;
  }

  return combined.slice(0, limit);
}

function formatCommandResult(
  command: string,
  cwd: string,
  result: CommandExecution,
): string {
  const lines = [
    `Command: ${command}`,
    `Cwd: ${cwd}`,
    `Exit Code: ${result.exitCode}`,
    "Stdout:",
    result.stdout || "(empty)",
    "Stderr:",
    result.stderr || "(empty)",
  ];

  if (result.truncated) {
    lines.push("Output was truncated.");
  }

  return lines.join("\n");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
