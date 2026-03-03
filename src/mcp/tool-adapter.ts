import type { Tool, ToolResult } from "../tools/interface";
import type { McpClientSession, McpContentBlock, McpListedTool } from "./client";

/** Converts discovered MCP tools into Jarcode-compatible tools. */
export function adaptMcpTools(
  serverName: string,
  session: McpClientSession,
  tools: McpListedTool[],
): Tool[] {
  return tools.map((tool) => ({
    definition: {
      name: toNamespacedToolName(serverName, tool.name),
      description:
        tool.description ?? `MCP tool ${tool.name} from ${serverName}`,
      inputSchema: tool.inputSchema,
    },
    execute: async (input: unknown): Promise<ToolResult> => {
      if (!isRecord(input)) {
        return {
          content: `MCP tool ${tool.name} requires an object input payload.`,
          isError: true,
        };
      }

      try {
        const result = await session.callTool(tool.name, input);
        return {
          content: formatMcpResult(result.blocks, result.structuredContent, result.raw),
          isError: result.isError,
        };
      } catch (error: unknown) {
        return {
          content: error instanceof Error ? error.message : "MCP tool call failed.",
          isError: true,
        };
      }
    },
  }));
}

/** Namespaces an MCP tool name with its server name. */
export function toNamespacedToolName(
  serverName: string,
  toolName: string,
): string {
  return `${serverName}__${toolName}`;
}

function formatMcpResult(
  blocks: McpContentBlock[],
  structuredContent: Record<string, unknown> | undefined,
  raw: unknown,
): string {
  const lines = blocks.flatMap(formatBlock);

  if (structuredContent) {
    lines.push(JSON.stringify(structuredContent, null, 2));
  }

  if (lines.length === 0) {
    return stringifyUnknown(raw);
  }

  return lines.join("\n\n");
}

function formatBlock(block: McpContentBlock): string[] {
  if (block.type === "text" && typeof block.text === "string") {
    return [block.text];
  }

  if (block.type === "resource" && isRecord(block.resource)) {
    return [formatResourceBlock(block.resource)];
  }

  if (block.type === "resource_link") {
    const name = typeof block.name === "string" ? block.name : "resource";
    const uri = typeof block.uri === "string" ? block.uri : "unknown";
    return [`${name}: ${uri}`];
  }

  if (block.type === "image") {
    return [`[image content: ${stringValue(block.mimeType) ?? "unknown mime type"}]`];
  }

  if (block.type === "audio") {
    return [`[audio content: ${stringValue(block.mimeType) ?? "unknown mime type"}]`];
  }

  return [stringifyUnknown(block)];
}

function formatResourceBlock(resource: Record<string, unknown>): string {
  const uri = stringValue(resource.uri) ?? "unknown";
  const text = stringValue(resource.text);
  const blob = stringValue(resource.blob);

  if (text) {
    return `${uri}\n${text}`;
  }

  if (blob) {
    return `${uri}\n[binary resource omitted]`;
  }

  return uri;
}

function stringifyUnknown(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
