import { readFile, writeFile } from "node:fs/promises";

import type { Tool } from "./interface";
import { resolveToolPath } from "./path";
import { createErrorResult, createSuccessResult } from "./result";
import type { ToolRuntimeOptions } from "./runtime";
import { createUnifiedDiff } from "../ui";

type EditFileInput = {
  path: string;
  search: string;
  replace: string;
  replaceAll?: boolean;
};

/** Creates the built-in edit_file tool. */
export function createEditFileTool(options: ToolRuntimeOptions): Tool {
  return {
    definition: {
      name: "edit_file",
      description: "Edit an existing file using exact string replacement.",
      inputSchema: {
        properties: {
          path: { type: "string" },
          search: { type: "string" },
          replace: { type: "string" },
          replaceAll: { type: "boolean" },
        },
        required: ["path", "search", "replace"],
      },
    },
    execute: async (input: unknown) => executeEditFile(options, input),
  };
}

async function executeEditFile(
  options: ToolRuntimeOptions,
  input: unknown,
) {
  const parsed = parseEditFileInput(input);
  if (!parsed.ok) {
    return createErrorResult(parsed.error);
  }

  const filePath = resolveToolPath(options.cwd, parsed.value.path);

  try {
    const before = await readFile(filePath, "utf8");
    const after = applyReplacement(before, parsed.value);

    if (!after.ok) {
      return createErrorResult(after.error);
    }

    const diff = createUnifiedDiff(parsed.value.path, before, after.value);
    const approved = options.yolo
      ? true
      : await options.approveDiff(`Apply changes to ${parsed.value.path}?`, diff);

    if (!approved) {
      return createErrorResult(`User denied edit_file for ${parsed.value.path}`);
    }

    await writeFile(filePath, after.value, "utf8");
    return createSuccessResult(`Edited ${parsed.value.path}`);
  } catch (error: unknown) {
    return createErrorResult(
      `Failed to edit ${parsed.value.path}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
}

function parseEditFileInput(input: unknown):
  | { ok: true; value: EditFileInput }
  | { ok: false; error: string } {
  if (
    !isRecord(input) ||
    typeof input.path !== "string" ||
    typeof input.search !== "string" ||
    typeof input.replace !== "string"
  ) {
    return {
      ok: false,
      error: "edit_file requires string path, search, and replace fields",
    };
  }

  if (input.replaceAll !== undefined && typeof input.replaceAll !== "boolean") {
    return { ok: false, error: "replaceAll must be a boolean" };
  }

  return {
    ok: true,
    value: {
      path: input.path,
      search: input.search,
      replace: input.replace,
      replaceAll: input.replaceAll,
    },
  };
}

function applyReplacement(
  source: string,
  input: EditFileInput,
): { ok: true; value: string } | { ok: false; error: string } {
  if (!source.includes(input.search)) {
    return { ok: false, error: `Search string not found in ${input.path}` };
  }

  const value = input.replaceAll
    ? source.split(input.search).join(input.replace)
    : source.replace(input.search, input.replace);

  return { ok: true, value };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
