import type { Tool, ToolDefinition } from "./interface";
import { createReadFileTool } from "./read-file";
import { createWriteFileTool } from "./write-file";
import { createEditFileTool } from "./edit-file";
import { createRunCommandTool } from "./run-command";
import { createListDirTool } from "./list-dir";
import { createSearchCodeTool } from "./search-code";
import { createWebFetchTool } from "./web-fetch";
import { approveFileChange, approveShellCommand } from "./approval";
import type { ToolRuntimeOptions } from "./runtime";

export type BuiltInToolOptions = {
  approveCommand?: ToolRuntimeOptions["approveCommand"];
  approveDiff?: ToolRuntimeOptions["approveDiff"];
  cwd: string;
  yolo: boolean;
  verbose: boolean;
  fetchUrl?: ToolRuntimeOptions["fetchUrl"];
  commandOutputLimit?: number;
};

/** Creates the built-in Phase 2 tool instances. */
export function getBuiltInTools(options: BuiltInToolOptions): Tool[] {
  const runtimeOptions: ToolRuntimeOptions = {
    cwd: options.cwd,
    yolo: options.yolo,
    verbose: options.verbose,
    approveDiff: options.approveDiff ?? approveFileChange,
    approveCommand: options.approveCommand ?? approveShellCommand,
    commandOutputLimit: options.commandOutputLimit ?? 20_000,
    fetchUrl: options.fetchUrl ?? (async (url: string) => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return response.text();
    }),
  };

  return [
    createReadFileTool(runtimeOptions),
    createWriteFileTool(runtimeOptions),
    createEditFileTool(runtimeOptions),
    createRunCommandTool(runtimeOptions),
    createListDirTool(runtimeOptions),
    createSearchCodeTool(runtimeOptions),
    createWebFetchTool(runtimeOptions),
  ];
}

/** Returns provider-facing tool definitions for a tool set. */
export function getToolDefinitions(tools: Tool[]): ToolDefinition[] {
  return tools.map((tool) => tool.definition);
}

/** Merges tool sets and rejects duplicate tool names. */
export function mergeTools(...toolGroups: Tool[][]): Tool[] {
  const merged: Tool[] = [];
  const seen = new Set<string>();

  for (const toolGroup of toolGroups) {
    for (const tool of toolGroup) {
      const name = tool.definition.name;
      if (seen.has(name)) {
        throw new Error(`Duplicate tool name: ${name}`);
      }

      seen.add(name);
      merged.push(tool);
    }
  }

  return merged;
}

/** Finds a tool by name. */
export function findTool(tools: Tool[], name: string): Tool | undefined {
  return tools.find((tool) => tool.definition.name === name);
}
