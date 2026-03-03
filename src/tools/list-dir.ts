import { readdir } from "node:fs/promises";
import { relative } from "node:path";

import type { Tool } from "./interface";
import { resolveToolPath } from "./path";
import { createErrorResult, createSuccessResult } from "./result";
import type { ToolRuntimeOptions } from "./runtime";

type ListDirInput = {
  depth?: number;
  path?: string;
  recursive?: boolean;
};

/** Creates the built-in list_dir tool. */
export function createListDirTool(options: ToolRuntimeOptions): Tool {
  return {
    definition: {
      name: "list_dir",
      description: "List files and directories in the current workspace.",
      inputSchema: {
        properties: {
          path: { type: "string" },
          recursive: { type: "boolean" },
          depth: { type: "number" },
        },
      },
    },
    execute: async (input: unknown) => executeListDir(options, input),
  };
}

async function executeListDir(options: ToolRuntimeOptions, input: unknown) {
  const parsed = parseListDirInput(input);
  if (!parsed.ok) {
    return createErrorResult(parsed.error);
  }

  const targetPath = resolveToolPath(options.cwd, parsed.value.path ?? ".");

  try {
    const lines = await listEntries(
      options.cwd,
      targetPath,
      parsed.value.recursive ?? false,
      parsed.value.depth,
      0,
    );
    return createSuccessResult(lines.join("\n"));
  } catch (error: unknown) {
    return createErrorResult(
      `Failed to list ${parsed.value.path ?? "."}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
}

async function listEntries(
  rootCwd: string,
  targetPath: string,
  recursive: boolean,
  maxDepth: number | undefined,
  depth: number,
): Promise<string[]> {
  const entries = await readdir(targetPath, { withFileTypes: true });
  const lines: string[] = [];

  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const fullPath = resolveToolPath(targetPath, entry.name);
    const prefix = "  ".repeat(depth);
    const displayPath = relative(rootCwd, fullPath) || entry.name;
    lines.push(`${prefix}${entry.isDirectory() ? "[dir]" : "[file]"} ${displayPath}`);

    if (
      entry.isDirectory() &&
      recursive &&
      (maxDepth === undefined || depth + 1 <= maxDepth)
    ) {
      lines.push(
        ...(await listEntries(rootCwd, fullPath, recursive, maxDepth, depth + 1)),
      );
    }
  }

  return lines;
}

function parseListDirInput(input: unknown):
  | { ok: true; value: ListDirInput }
  | { ok: false; error: string } {
  if (input === undefined) {
    return { ok: true, value: {} };
  }

  if (!isRecord(input)) {
    return { ok: false, error: "list_dir input must be an object" };
  }

  if (input.path !== undefined && typeof input.path !== "string") {
    return { ok: false, error: "path must be a string" };
  }

  if (input.recursive !== undefined && typeof input.recursive !== "boolean") {
    return { ok: false, error: "recursive must be a boolean" };
  }

  if (input.depth !== undefined && !isNonNegativeInteger(input.depth)) {
    return { ok: false, error: "depth must be a non-negative integer" };
  }

  return {
    ok: true,
    value: {
      path: input.path,
      recursive: input.recursive,
      depth: input.depth,
    },
  };
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
