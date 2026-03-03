import { readFile, stat } from "node:fs/promises";

import type { Tool } from "./interface";
import { createErrorResult, createSuccessResult } from "./result";
import { resolveToolPath } from "./path";
import type { ToolRuntimeOptions } from "./runtime";

type ReadFileInput = {
  path: string;
  startLine?: number;
  endLine?: number;
};

/** Creates the built-in read_file tool. */
export function createReadFileTool(options: ToolRuntimeOptions): Tool {
  return {
    definition: {
      name: "read_file",
      description: "Read a file from the current workspace.",
      inputSchema: {
        properties: {
          path: { type: "string" },
          startLine: { type: "number" },
          endLine: { type: "number" },
        },
        required: ["path"],
      },
    },
    execute: async (input: unknown) => executeReadFile(options, input),
  };
}

async function executeReadFile(
  options: ToolRuntimeOptions,
  input: unknown,
) {
  const parsed = parseReadFileInput(input);
  if (!parsed.ok) {
    return createErrorResult(parsed.error);
  }

  const filePath = resolveToolPath(options.cwd, parsed.value.path);

  try {
    const fileStats = await stat(filePath);
    if (fileStats.isDirectory()) {
      return createErrorResult(`Cannot read directory: ${parsed.value.path}`);
    }

    const fileContents = await readFile(filePath, "utf8");
    const selected = selectLines(fileContents, parsed.value);
    if (!selected.ok) {
      return createErrorResult(selected.error);
    }

    return createSuccessResult(selected.value);
  } catch (error: unknown) {
    return createErrorResult(
      `Failed to read ${parsed.value.path}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
}

function parseReadFileInput(input: unknown):
  | { ok: true; value: ReadFileInput }
  | { ok: false; error: string } {
  if (!isRecord(input) || typeof input.path !== "string") {
    return { ok: false, error: "read_file requires a string path" };
  }

  if (input.startLine !== undefined && !isPositiveInteger(input.startLine)) {
    return { ok: false, error: "startLine must be a positive integer" };
  }

  if (input.endLine !== undefined && !isPositiveInteger(input.endLine)) {
    return { ok: false, error: "endLine must be a positive integer" };
  }

  if (
    typeof input.startLine === "number" &&
    typeof input.endLine === "number" &&
    input.endLine < input.startLine
  ) {
    return { ok: false, error: "endLine must be greater than or equal to startLine" };
  }

  return {
    ok: true,
    value: {
      path: input.path,
      startLine: input.startLine,
      endLine: input.endLine,
    },
  };
}

function selectLines(
  fileContents: string,
  input: ReadFileInput,
): { ok: true; value: string } | { ok: false; error: string } {
  if (input.startLine === undefined && input.endLine === undefined) {
    return {
      ok: true,
      value: `Path: ${input.path}\n${fileContents}`,
    };
  }

  const lines = fileContents.split("\n");
  const start = (input.startLine ?? 1) - 1;
  const end = input.endLine ?? lines.length;

  if (start >= lines.length) {
    return { ok: false, error: "startLine exceeds file length" };
  }

  return {
    ok: true,
    value: `Path: ${input.path} (lines ${start + 1}-${end})\n${lines.slice(start, end).join("\n")}`,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}
