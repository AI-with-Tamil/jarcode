import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import type { Tool } from "./interface";
import { resolveToolPath } from "./path";
import { createErrorResult, createSuccessResult } from "./result";
import type { ToolRuntimeOptions } from "./runtime";
import { createUnifiedDiff } from "../ui";

type WriteFileInput = {
  path: string;
  content: string;
};

/** Creates the built-in write_file tool. */
export function createWriteFileTool(options: ToolRuntimeOptions): Tool {
  return {
    definition: {
      name: "write_file",
      description: "Create or overwrite a file in the current workspace.",
      inputSchema: {
        properties: {
          path: { type: "string" },
          content: { type: "string" },
        },
        required: ["path", "content"],
      },
    },
    execute: async (input: unknown) => executeWriteFile(options, input),
  };
}

async function executeWriteFile(
  options: ToolRuntimeOptions,
  input: unknown,
) {
  const parsed = parseWriteFileInput(input);
  if (!parsed.ok) {
    return createErrorResult(parsed.error);
  }

  const filePath = resolveToolPath(options.cwd, parsed.value.path);
  const previous = await readExistingFile(filePath);
  const diff = createUnifiedDiff(parsed.value.path, previous, parsed.value.content);
  const approved = options.yolo
    ? true
    : await options.approveDiff(`Apply changes to ${parsed.value.path}?`, diff);

  if (!approved) {
    return createErrorResult(`User denied write_file for ${parsed.value.path}`);
  }

  try {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, parsed.value.content, "utf8");
    return createSuccessResult(`Wrote ${parsed.value.path}`);
  } catch (error: unknown) {
    return createErrorResult(
      `Failed to write ${parsed.value.path}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
}

function parseWriteFileInput(input: unknown):
  | { ok: true; value: WriteFileInput }
  | { ok: false; error: string } {
  if (
    !isRecord(input) ||
    typeof input.path !== "string" ||
    typeof input.content !== "string"
  ) {
    return {
      ok: false,
      error: "write_file requires string path and content fields",
    };
  }

  return {
    ok: true,
    value: {
      path: input.path,
      content: input.content,
    },
  };
}

async function readExistingFile(filePath: string): Promise<string> {
  try {
    return await readFile(filePath, "utf8");
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return "";
    }

    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
