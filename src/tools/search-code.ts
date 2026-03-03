import { spawn } from "node:child_process";
import { resolve } from "node:path";

import type { Tool } from "./interface";
import { createErrorResult, createSuccessResult } from "./result";
import type { ToolRuntimeOptions } from "./runtime";

type SearchCodeInput = {
  caseSensitive?: boolean;
  path?: string;
  pattern: string;
};

/** Creates the built-in search_code tool. */
export function createSearchCodeTool(options: ToolRuntimeOptions): Tool {
  return {
    definition: {
      name: "search_code",
      description: "Search the codebase using ripgrep.",
      inputSchema: {
        properties: {
          pattern: { type: "string" },
          path: { type: "string" },
          caseSensitive: { type: "boolean" },
        },
        required: ["pattern"],
      },
    },
    execute: async (input: unknown) => executeSearchCode(options, input),
  };
}

async function executeSearchCode(options: ToolRuntimeOptions, input: unknown) {
  const parsed = parseSearchCodeInput(input);
  if (!parsed.ok) {
    return createErrorResult(parsed.error);
  }

  const cwd = parsed.value.path
    ? resolve(options.cwd, parsed.value.path)
    : options.cwd;
  const args = [
    "--line-number",
    "--with-filename",
    "--color",
    "never",
    ...(parsed.value.caseSensitive ? [] : ["-i"]),
    parsed.value.pattern,
    cwd,
  ];

  try {
    const result = await runRipgrep(args, options.commandOutputLimit);
    if (result.code === 2) {
      return createErrorResult(result.stderr || "ripgrep failed");
    }

    if (result.code === 1 || result.stdout.length === 0) {
      return createSuccessResult(`No matches found for "${parsed.value.pattern}".`);
    }

    return createSuccessResult(result.stdout.trimEnd());
  } catch (error: unknown) {
    return createErrorResult(
      `Failed to search code: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
}

function runRipgrep(
  args: string[],
  outputLimit: number,
): Promise<{ code: number; stderr: string; stdout: string }> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn("rg", args, { shell: false });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk: Buffer | string) => {
      stdout = appendOutput(stdout, chunk.toString(), outputLimit);
    });
    child.stderr.on("data", (chunk: Buffer | string) => {
      stderr = appendOutput(stderr, chunk.toString(), outputLimit);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolvePromise({ code: code ?? 0, stderr, stdout });
    });
  });
}

function appendOutput(current: string, next: string, limit: number): string {
  const combined = `${current}${next}`;
  return combined.length <= limit ? combined : combined.slice(0, limit);
}

function parseSearchCodeInput(input: unknown):
  | { ok: true; value: SearchCodeInput }
  | { ok: false; error: string } {
  if (!isRecord(input) || typeof input.pattern !== "string") {
    return { ok: false, error: "search_code requires a string pattern" };
  }

  if (input.path !== undefined && typeof input.path !== "string") {
    return { ok: false, error: "path must be a string" };
  }

  if (input.caseSensitive !== undefined && typeof input.caseSensitive !== "boolean") {
    return { ok: false, error: "caseSensitive must be a boolean" };
  }

  return {
    ok: true,
    value: {
      pattern: input.pattern,
      path: input.path,
      caseSensitive: input.caseSensitive,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
