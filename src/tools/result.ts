import type { ToolResult } from "./interface";

/** Creates a successful tool result. */
export function createSuccessResult(content: string): ToolResult {
  return { content, isError: false };
}

/** Creates a failed tool result. */
export function createErrorResult(content: string): ToolResult {
  return { content, isError: true };
}
