import { tmpdir } from "node:os";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";

import type { ToolRuntimeOptions } from "../../src/tools/runtime";

/** Creates a temporary test directory. */
export async function createTempDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), "jarcode-tools-"));
}

/** Removes a temporary test directory. */
export async function removeTempDir(path: string): Promise<void> {
  await rm(path, { recursive: true, force: true });
}

/** Creates runtime options for built-in tool tests. */
export function createToolRuntimeOptions(
  cwd: string,
  overrides: Partial<ToolRuntimeOptions> = {},
): ToolRuntimeOptions {
  return {
    cwd,
    yolo: true,
    verbose: false,
    approveDiff: async () => true,
    approveCommand: async () => true,
    commandOutputLimit: 20_000,
    fetchUrl: async () => "<html><body>demo</body></html>",
    ...overrides,
  };
}
