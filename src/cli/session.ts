import type { AgentTurnHooks } from "../agent";
import { runAgentTurn } from "../agent";
import type { Message, ToolCall } from "../agent/types";
import { clearConversationHistory } from "./commands/clear";
import { getHelpText } from "./commands/help";
import { switchModel } from "./commands/model";
import type { ResolvedConfig } from "../config/types";
import type { LLMProvider } from "../providers/interface";
import type { Tool } from "../tools/interface";
import {
  createLineUiSession,
  createTerminalUiSession,
  type UiSession,
} from "../ui";

type SharedSessionOptions = {
  config: ResolvedConfig;
  maxToolCalls: number;
  provider: LLMProvider;
  tools: Tool[];
};

type RunPromptTurnOptions = {
  hooks?: AgentTurnHooks;
  maxToolCalls: number;
  messages: Message[];
  provider: LLMProvider;
  tools: Tool[];
};

export type CliSession = {
  runInteractiveLoop(options: SharedSessionOptions): Promise<void>;
  runPromptTurn(options: RunPromptTurnOptions): Promise<Message[]>;
  ui: UiSession;
};

/** Creates the shared CLI session controller. */
export function createCliSession(context: {
  approvalMode: "SAFE" | "YOLO";
  cwd: string;
  maxTurns: number;
  mcpCount: number;
  mcpSummary?: string;
  model: string;
  oneShot: boolean;
  provider: string;
  stdinIsTTY?: boolean;
  stdoutIsTTY?: boolean;
  ui?: UiSession;
}): CliSession {
  const interactive = Boolean(context.stdinIsTTY ?? process.stdin.isTTY)
    && Boolean(context.stdoutIsTTY ?? process.stdout.isTTY);
  const useTerminalSession = interactive && !context.oneShot;
  const ui = context.ui ?? (useTerminalSession
    ? createTerminalUiSession({
        approvalMode: context.approvalMode,
        cwd: context.cwd,
        interactive,
        maxTurns: context.maxTurns,
        mcpCount: context.mcpCount,
        mcpSummary: context.mcpSummary,
        model: context.model,
        oneShot: context.oneShot,
        provider: context.provider,
      })
    : createLineUiSession({
        approvalMode: context.approvalMode,
        cwd: context.cwd,
        interactive,
        maxTurns: context.maxTurns,
        mcpCount: context.mcpCount,
        mcpSummary: context.mcpSummary,
        model: context.model,
        oneShot: context.oneShot,
        provider: context.provider,
      }));

  return {
    async runInteractiveLoop(options: SharedSessionOptions) {
      let messages: Message[] = [];
      let provider = options.provider;
      let config = options.config;

      while (true) {
        const input = await ui.readInput();
        if (input === null) {
          ui.appendInfo("Exiting Jarcode.");
          return;
        }

        const trimmed = input.trim();
        if (trimmed.length === 0) {
          continue;
        }

        if (trimmed.startsWith("/")) {
          const next = handleSlashCommand(trimmed, messages, config, provider, ui);
          messages = next.messages;
          config = next.config;
          provider = next.provider;
          continue;
        }

        ui.appendUserMessage(trimmed);
        messages = await this.runPromptTurn({
          maxToolCalls: options.maxToolCalls,
          messages: [...messages, { role: "user", content: trimmed }],
          provider,
          tools: options.tools,
        });
      }
    },
    async runPromptTurn(options: RunPromptTurnOptions) {
      const result = await runAgentTurn({
        maxToolCalls: options.maxToolCalls,
        messages: options.messages,
        provider: options.provider,
        tools: options.tools,
        hooks: options.hooks ?? createAgentHooks(ui),
      });
      ui.finishAssistantMessage();
      ui.setTurnState("complete");
      return result.messages;
    },
    ui,
  };
}

/** Creates CLI-owned approval handlers for built-in tools. */
export function createApprovalHandlers(
  ui: UiSession,
  options: {
    interactive: boolean;
    yolo: boolean;
  },
): {
  approveCommand: (message: string, command: string) => Promise<boolean>;
  approveDiff: (message: string, diffText: string) => Promise<boolean>;
} {
  return {
    approveCommand: async (message: string, command: string) => {
      if (options.yolo) {
        return true;
      }

      if (!options.interactive) {
        return false;
      }

      const approved = await ui.requestCommandApproval(message, command);
      if (approved) {
        ui.setTurnState("executing_tool");
      }

      return approved;
    },
    approveDiff: async (message: string, diffText: string) => {
      if (options.yolo) {
        return true;
      }

      if (!options.interactive) {
        return false;
      }

      const approved = await ui.requestDiffApproval(message, diffText);
      if (approved) {
        ui.setTurnState("executing_tool");
      }

      return approved;
    },
  };
}

function handleSlashCommand(
  input: string,
  messages: Message[],
  config: ResolvedConfig,
  provider: LLMProvider,
  ui: UiSession,
): { config: ResolvedConfig; messages: Message[]; provider: LLMProvider } {
  if (input === "/help") {
    ui.appendInfo(getHelpText());
    return { messages, config, provider };
  }

  if (input === "/clear") {
    ui.appendInfo("Conversation cleared.");
    return { messages: clearConversationHistory(), config, provider };
  }

  if (input.startsWith("/model ")) {
    const modelId = input.slice("/model ".length).trim();
    if (modelId.length === 0) {
      ui.appendError("Usage: /model <model-id>");
      return { messages, config, provider };
    }

    try {
      const next = switchModel(config, modelId);
      ui.appendInfo(`Switched model to ${modelId}.`);
      return {
        messages,
        config: next.config,
        provider: next.provider,
      };
    } catch (error: unknown) {
      ui.appendError(
        error instanceof Error ? error.message : "Failed to switch model",
      );
      return { messages, config, provider };
    }
  }

  ui.appendError(`Unknown command: ${input}`);
  return { messages, config, provider };
}

function createAgentHooks(ui: UiSession): AgentTurnHooks {
  return {
    onDelta: (delta) => {
      if (delta.type === "text" && delta.content) {
        ui.streamAssistantText(delta.content);
      }

      if (delta.type === "error" && delta.content) {
        ui.appendError(delta.content);
      }
    },
    onToolCallReady: (toolCall) => {
      ui.appendToolEvent({
        id: toolCall.id,
        name: toolCall.name,
        state: "running",
        summary: summarizeToolCall(toolCall),
      });
    },
    onToolCallStart: (toolCall) => {
      ui.appendToolEvent({
        id: toolCall.id,
        name: toolCall.name ?? "unknown",
        state: "running",
        summary: "",
      });
    },
    onToolResult: (toolCall, result) => {
      ui.toolCallUsed();
      ui.appendToolEvent({
        id: toolCall.id,
        name: toolCall.name,
        state: result.isError ? "failed" : "done",
        summary: summarizeToolCall(toolCall),
      });
      ui.appendToolResult(toolCall.name, result.content, result.isError);
    },
    onTurnStateChange: (state) => {
      ui.setTurnState(state);
    },
  };
}

function summarizeToolCall(toolCall: ToolCall): string {
  const getString = (key: string): string | undefined => {
    const value = toolCall.arguments[key];
    return typeof value === "string" ? value : undefined;
  };

  if (toolCall.name === "read_file" || toolCall.name === "write_file" || toolCall.name === "edit_file") {
    return getString("path") ?? "…";
  }

  if (toolCall.name === "run_command") {
    return truncateSummary(getString("command") ?? "…");
  }

  if (toolCall.name === "list_dir") {
    return getString("path") ?? ".";
  }

  if (toolCall.name === "search_code") {
    return getString("pattern") ?? "…";
  }

  if (toolCall.name === "web_fetch") {
    return summarizeUrl(getString("url"));
  }

  const firstValue = Object.values(toolCall.arguments).find((value) => {
    return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
  });

  return firstValue === undefined ? toolCall.name : truncateSummary(String(firstValue));
}

function summarizeUrl(url: string | undefined): string {
  if (!url) {
    return "…";
  }

  try {
    return new URL(url).hostname;
  } catch {
    return truncateSummary(url);
  }
}

function truncateSummary(value: string): string {
  return value.length <= 60 ? value : `${value.slice(0, 59)}…`;
}
