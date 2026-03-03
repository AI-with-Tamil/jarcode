import type { Delta, Message, ModelConfig } from "../agent/types";
import type { LLMProvider } from "./interface";
import type { ToolDefinition } from "../tools/interface";

type PendingToolCall = {
  arguments: Record<string, unknown>;
  id: string;
  name: string;
};

/** Demo-only provider for exercising the CLI and tools without an API key. */
export class MockProvider implements LLMProvider {
  public readonly model: ModelConfig = {
    id: "jarcode-demo",
    provider: "anthropic",
    maxContextTokens: 8_000,
    maxOutputTokens: 1_024,
    supportsStreaming: true,
    supportsToolUse: true,
  };

  public async *chat(
    messages: Message[],
    _tools: ToolDefinition[],
  ): AsyncGenerator<Delta> {
    const latestToolMessage = findLatestToolMessage(messages);
    if (latestToolMessage) {
      yield* streamText(
        [
          "Demo mode received the tool result.",
          "",
          latestToolMessage.content,
        ].join("\n"),
      );
      return;
    }

    const latestUserMessage = findLatestUserMessage(messages);
    if (!latestUserMessage) {
      yield* streamText("Demo mode is ready.");
      return;
    }

    const pending = parseDemoRequest(latestUserMessage.content);
    if (!pending) {
      yield* streamText(getDemoHelpText());
      return;
    }

    yield {
      type: "tool_call_start",
      toolCall: {
        id: pending.id,
        name: pending.name,
      },
    };
    yield {
      type: "tool_call_delta",
      toolCall: {
        id: pending.id,
        arguments: JSON.stringify(pending.arguments),
      },
    };
    yield {
      type: "tool_call_end",
      toolCall: {
        id: pending.id,
      },
    };
  }

  public async countTokens(messages: Message[]): Promise<number> {
    return messages.reduce((total, message) => total + message.content.length, 0);
  }
}

function findLatestUserMessage(messages: Message[]): Message | undefined {
  return [...messages].reverse().find((message) => message.role === "user");
}

function findLatestToolMessage(messages: Message[]): Message | undefined {
  return [...messages].reverse().find((message) => message.role === "tool");
}

function parseDemoRequest(content: string): PendingToolCall | null {
  const trimmed = content.trim();

  if (trimmed.startsWith("demo read ")) {
    return {
      id: "demo-read",
      name: "read_file",
      arguments: {
        path: trimmed.slice("demo read ".length).trim(),
      },
    };
  }

  if (trimmed.startsWith("demo write ")) {
    const remainder = trimmed.slice("demo write ".length).trim();
    const [path, ...contentParts] = remainder.split(" ");
    if (!path || contentParts.length === 0) {
      return null;
    }

    return {
      id: "demo-write",
      name: "write_file",
      arguments: {
        path,
        content: contentParts.join(" "),
      },
    };
  }

  if (trimmed.startsWith("demo edit ")) {
    const remainder = trimmed.slice("demo edit ".length).trim();
    const [path, search, replace, replaceAll] = remainder.split(" ");
    if (!path || !search || !replace) {
      return null;
    }

    return {
      id: "demo-edit",
      name: "edit_file",
      arguments: {
        path,
        search,
        replace,
        replaceAll: replaceAll === "all",
      },
    };
  }

  if (trimmed.startsWith("demo run ")) {
    return {
      id: "demo-run",
      name: "run_command",
      arguments: {
        command: trimmed.slice("demo run ".length).trim(),
      },
    };
  }

  return null;
}

async function* streamText(text: string): AsyncGenerator<Delta> {
  const parts = text.split(/(\s+)/).filter((part) => part.length > 0);

  for (const part of parts) {
    yield {
      type: "text",
      content: part,
    };
  }
}

function getDemoHelpText(): string {
  return [
    "Demo mode is active.",
    "Try one of these prompts:",
    '  demo read README.md',
    '  demo write demo.txt hello from demo mode',
    '  demo edit demo.txt hello goodbye',
    '  demo run pwd',
  ].join("\n");
}
