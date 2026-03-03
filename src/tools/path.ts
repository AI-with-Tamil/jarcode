import { isAbsolute, resolve } from "node:path";

/** Resolves a tool path against the current workspace. */
export function resolveToolPath(cwd: string, inputPath: string): string {
  return isAbsolute(inputPath) ? inputPath : resolve(cwd, inputPath);
}
