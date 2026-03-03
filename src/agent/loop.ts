import { buildContextMessages } from "./context";
import type { Delta, Message, ToolCall, ToolCallDelta } from "./types";
import type { LLMProvider } from "../providers/interface";
import type { Tool, ToolResult } from "../tools/interface";

type ToolCallBuffer = {
  id: string;
  name?: string;
  arguments: string;
  completed: boolean;
};

type ToolExecutionRequest =
  | { type: "call"; toolCall: ToolCall }
  | { type: "error"; toolCallId: string; message: string };

export type AgentTurnHooks = {
  onDelta?: (delta: Delta) => void;
  onToolCallReady?: (toolCall: ToolCall) => void;
  onToolCallStart?: (toolCall: ToolCallDelta) => void;
  onToolStart?: (toolCall: ToolCall) => void;
  onToolResult?: (toolCall: ToolCall, result: ToolResult) => void;
  onTurnStateChange?: (
    state:
      | "thinking"
      | "streaming"
      | "executing_tool"
      | "waiting_for_approval"
      | "complete",
  ) => void;
};

export type AgentTurnOptions = {
  hooks?: AgentTurnHooks;
  maxToolCalls: number;
  messages: Message[];
  provider: LLMProvider;
  tools: Tool[];
};

export type AgentTurnResult = {
  messages: Message[];
};

/** Runs one agent turn, including any provider-requested tool calls. */
export async function runAgentTurn(
  options: AgentTurnOptions,
): Promise<AgentTurnResult> {
  const messages = [...options.messages];
  let executedToolCalls = 0;

  while (true) {
    options.hooks?.onTurnStateChange?.("thinking");
    const streamed = await streamProviderTurn(
      messages,
      options.provider,
      options.tools,
      options.hooks,
    );
    appendAssistantText(messages, streamed.assistantText);

    if (streamed.toolCalls.length === 0) {
      options.hooks?.onTurnStateChange?.("complete");
      return { messages };
    }

    for (const request of streamed.toolCalls) {
      if (executedToolCalls >= options.maxToolCalls) {
        messages.push({
          role: "assistant",
          content: `Stopped after reaching the max tool call limit of ${options.maxToolCalls}.`,
        });
        return { messages };
      }

      const result = await executeToolRequest(request, options.tools, options.hooks);
      messages.push({
        role: "tool",
        content: result.content,
        toolCallId: result.toolCallId,
      });
      executedToolCalls += 1;
    }
  }
}

async function streamProviderTurn(
  messages: Message[],
  provider: LLMProvider,
  tools: Tool[],
  hooks: AgentTurnHooks | undefined,
): Promise<{ assistantText: string; toolCalls: ToolExecutionRequest[] }> {
  const toolBuffers = new Map<string, ToolCallBuffer>();
  const toolOrder: string[] = [];
  let assistantText = "";
  let hasStreamedText = false;

  for await (const delta of provider.chat(
    buildContextMessages(messages),
    tools.map((tool) => tool.definition),
  )) {
    hooks?.onDelta?.(delta);

    if (delta.type === "text" && delta.content) {
      if (!hasStreamedText) {
        hooks?.onTurnStateChange?.("streaming");
        hasStreamedText = true;
      }
      assistantText += delta.content;
      continue;
    }

    if (delta.type === "tool_call_start" && delta.toolCall) {
      hooks?.onToolCallStart?.(delta.toolCall);
      toolBuffers.set(delta.toolCall.id, {
        id: delta.toolCall.id,
        name: delta.toolCall.name,
        arguments: "",
        completed: false,
      });
      toolOrder.push(delta.toolCall.id);
      continue;
    }

    if (delta.type === "tool_call_delta" && delta.toolCall?.arguments) {
      const buffer = toolBuffers.get(delta.toolCall.id);
      if (buffer) {
        buffer.arguments += delta.toolCall.arguments;
      }
      continue;
    }

    if (delta.type === "tool_call_end" && delta.toolCall) {
      const buffer = toolBuffers.get(delta.toolCall.id);
      if (buffer) {
        buffer.completed = true;
      }
    }
  }

  return {
    assistantText,
    toolCalls: parseCompletedToolCalls(toolBuffers, toolOrder),
  };
}

async function executeToolRequest(
  request: ToolExecutionRequest,
  tools: Tool[],
  hooks: AgentTurnHooks | undefined,
): Promise<ToolResult & { toolCallId: string }> {
  if (request.type === "error") {
    return {
      content: request.message,
      isError: true,
      toolCallId: request.toolCallId,
    };
  }

  const { toolCall } = request;
  hooks?.onTurnStateChange?.("executing_tool");
  hooks?.onToolCallReady?.(toolCall);
  hooks?.onToolStart?.(toolCall);
  const tool = tools.find((entry) => entry.definition.name === toolCall.name);
  const result = tool
    ? await tool.execute(toolCall.arguments)
    : { content: `Unknown tool: ${toolCall.name}`, isError: true };
  hooks?.onToolResult?.(toolCall, result);
  return { ...result, toolCallId: toolCall.id };
}

function parseCompletedToolCalls(
  toolBuffers: Map<string, ToolCallBuffer>,
  toolOrder: string[],
): ToolExecutionRequest[] {
  return toolOrder.flatMap((toolCallId) => {
    const buffer = toolBuffers.get(toolCallId);
    if (!buffer) {
      return [];
    }

    if (!buffer.name) {
      return [
        {
          type: "error",
          toolCallId: buffer.id,
          message: "Tool call was missing a tool name.",
        },
      ];
    }

    if (!buffer.completed) {
      return [];
    }

    return [parseToolCallBuffer(buffer)];
  });
}

function parseToolCallBuffer(buffer: ToolCallBuffer): ToolExecutionRequest {
  try {
    const parsed = JSON.parse(buffer.arguments) as unknown;
    return {
      type: "call",
      toolCall: {
        id: buffer.id,
        name: buffer.name ?? "unknown",
        arguments: isRecord(parsed) ? parsed : { value: parsed },
      },
    };
  } catch {
    return {
      type: "error",
      toolCallId: buffer.id,
      message: `Tool call arguments for ${buffer.name ?? "unknown"} were invalid JSON.`,
    };
  }
}

function appendAssistantText(messages: Message[], assistantText: string): void {
  if (assistantText.trim().length === 0) {
    return;
  }

  messages.push({
    role: "assistant",
    content: assistantText,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
