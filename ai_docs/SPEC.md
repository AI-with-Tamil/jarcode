# Jarcode — Technical Specification

> This is the source of truth for what Jarcode is, what it does, and how it works.
> Read this before writing any code. Read this before opening a PR.

---

## What is Jarcode?

Jarcode is a command-line AI coding assistant. You run it in your terminal, it connects to an LLM (Claude, GPT, or Gemini — your choice), and it helps you write, edit, debug, and understand code.

What makes it different from a chatbot is that it can **act**. It can read your files, edit them, run shell commands, and search your codebase — all autonomously, in a loop, until the task is done. You stay in control: it asks before doing anything destructive.

It's open-source, runs locally, uses your own API keys, and is extensible through MCP (Model Context Protocol) so you can plug in any tool server you want.

---

## How It Works (The Agent Loop)

This is the core of the entire tool. Everything else supports this loop:

```
1. You type a message
2. Jarcode builds context (your message + conversation history + system prompt + available tools)
3. Jarcode sends all of that to the LLM
4. The LLM streams a response back
5. If the LLM wants to use a tool → Jarcode executes it → sends the result back → go to step 3
6. If the LLM is done talking → show the final answer → wait for your next message
```

Rules:
- Responses always stream token-by-token. No waiting for the full answer.
- Tool results go back into the conversation. This is what makes it agentic — the LLM sees what happened and decides what to do next.
- There's a safety cap (default: 25 tool calls per turn) to prevent infinite loops.
- You can cancel mid-stream with Ctrl+C.

---

## Commands

### Starting Jarcode

```bash
# Interactive mode — starts a REPL
jarcode

# One-shot mode — runs a single prompt and exits
jarcode "find all TODO comments in this project"
```

### Setup

```bash
# First-time setup wizard — walks you through API keys and provider selection
jarcode init

# View or edit your config
jarcode config
```

### Session Commands (inside the REPL)

Once you're in an interactive session, these slash commands are available:

| Command   | What it does                                  |
|-----------|-----------------------------------------------|
| `/help`   | Show available commands                       |
| `/clear`  | Clear conversation history, start fresh       |
| `/model`  | Switch the active model mid-session           |
| `/cost`   | Show token usage and estimated cost so far    |

### CLI Flags

| Flag           | What it does                               | Default     |
|----------------|--------------------------------------------|-------------|
| `--provider`   | Which LLM provider to use                  | From config |
| `--model`      | Which specific model to use                | From config |
| `--yolo`       | Skip all approval prompts (auto-yes)       | `false`     |
| `--max-turns`  | Max tool calls per turn before stopping    | `25`        |
| `--verbose`    | Show detailed logs of tool execution       | `false`     |
| `--no-mcp`     | Don't connect to any MCP servers           | `false`     |

---

## Providers

Jarcode supports three LLM providers. You choose which one to use — the agent doesn't care, it talks to all of them through the same interface.

### Supported Providers

| Provider    | SDK                          | Example Models                     |
|-------------|------------------------------|------------------------------------|
| **Anthropic** | `@anthropic-ai/sdk`        | Claude Sonnet 4.6, Claude Opus 4.6     |
| **OpenAI**    | `openai`                   | GPT-4o, GPT-5, GPT-5.3-codex               |
| **Gemini**    | `@google/generative-ai`    | Gemini 3 Pro, Gemini 3 Flash  |

### How Provider Abstraction Works

Every provider implements the same interface:

```typescript
interface LLMProvider {
  chat(messages: Message[], tools: Tool[]): AsyncStream<Delta>
  countTokens(messages: Message[]): number
  model: ModelConfig
}
```

The agent only ever calls `provider.chat()`. It never knows or cares whether it's talking to Claude, GPT, or Gemini. Swapping providers is a config change, not a code change.

Each provider adapter lives in its own file:
- `src/providers/anthropic.ts`
- `src/providers/openai.ts`
- `src/providers/gemini.ts`

All three must support:
- Streaming responses (token-by-token)
- Tool use (function calling)
- Token counting

### Future: Local Models

Support for local models via Ollama / LM Studio is planned for v1.1, not v1.0.

---

## Tools (What the Agent Can Do)

Tools are the agent's hands. The LLM decides which tools to call based on the task. Each tool has a JSON schema (so the LLM knows the input format) and an executor (the code that actually runs it).

### Built-in Tools

| Tool           | What it does                                                      |
|----------------|-------------------------------------------------------------------|
| `read_file`    | Read a file's contents. Supports optional start/end line ranges.  |
| `write_file`   | Create a new file or overwrite an existing one. Shows a diff preview and asks for approval before writing. |
| `edit_file`    | Make surgical edits to a file using search-and-replace. Safer than rewriting the whole file. Shows a diff and asks for approval. |
| `run_command`  | Run a shell command and capture its stdout and stderr. Always asks for approval unless `--yolo` is set. |
| `list_dir`     | List the contents of a directory. Supports recursive listing and depth limits. |
| `search_code`  | Search the codebase for a pattern using ripgrep. Fast, respects .gitignore. |
| `web_fetch`    | Fetch a URL and extract its text content. Useful for reading docs, error pages, or Stack Overflow answers. |

### Tool Interface

Every tool — built-in or from MCP — follows this contract:

```typescript
interface Tool {
  name: string
  description: string
  inputSchema: JSONSchema7       // Sent to the LLM so it knows the expected input
  execute(input: unknown): Promise<ToolResult>  // Runs locally on your machine
}

interface ToolResult {
  content: string
  isError: boolean
}
```

### Approval Rules

Some tools are destructive (they change files or run commands). These always ask for your approval before executing:

| Tool         | Requires Approval? | Why                                             |
|--------------|--------------------|-------------------------------------------------|
| `read_file`  | No                 | Read-only, no side effects                      |
| `list_dir`   | No                 | Read-only, no side effects                      |
| `search_code`| No                 | Read-only, no side effects                      |
| `web_fetch`  | No                 | Read-only, just fetches content                 |
| `write_file` | **Yes**            | Creates or overwrites files                     |
| `edit_file`  | **Yes**            | Modifies existing files                         |
| `run_command`| **Yes**            | Executes arbitrary shell commands               |

When approval is required, Jarcode shows you exactly what it's about to do (a diff for file changes, the command string for shell commands) and waits for you to confirm.

The `--yolo` flag skips all approval prompts.

---

## MCP (Model Context Protocol)

MCP is how Jarcode becomes extensible. Instead of hardcoding every possible integration, Jarcode acts as an MCP client that can connect to any MCP server. When it connects, it discovers the server's tools automatically and makes them available to the agent.

### What This Means in Practice

- You want GitHub integration? Point Jarcode at a GitHub MCP server.
- You want database access? Point it at a database MCP server.
- Someone builds a new MCP server for Jira, Slack, or anything else? Jarcode picks it up without any code changes.

### How It Works

1. You define MCP servers in your project config (`.jarcode.json`)
2. When Jarcode starts, it connects to each server and asks "what tools do you have?"
3. Those tools get merged with the built-in tools into one unified registry
4. The agent can now use any of them

### Transport

MCP supports two transport types:
- **stdio** — the server runs as a subprocess, communication happens over stdin/stdout
- **SSE** — the server runs as an HTTP service, communication happens over Server-Sent Events

Jarcode supports both.

### Configuration

MCP servers are defined in the project config:

```json
{
  "mcpServers": {
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "${GITHUB_TOKEN}"
      }
    },
    "my-custom-server": {
      "command": "node",
      "args": ["./tools/my-mcp-server.js"]
    }
  }
}
```

---

## Config

Jarcode has a layered config system. Settings are resolved in this order (last one wins):

```
Defaults → User Config → Project Config → Environment Variables → CLI Flags
```

### User Config

Location: `~/.jarcode/config.json`

This is your personal config — API keys, your preferred provider, your default model. It applies everywhere.

```json
{
  "provider": "anthropic",
  "model": "claude-sonnet-4-20250514",
  "apiKeys": {
    "anthropic": "sk-ant-...",
    "openai": "sk-...",
    "gemini": "AIza..."
  },
  "maxTurns": 25
}
```

### Project Config

Location: `.jarcode.json` in the project root

This is project-specific config — MCP servers to connect to, paths to ignore, extra instructions for the system prompt. It gets committed to the repo so everyone on the team shares it.

```json
{
  "ignore": [
    "node_modules",
    "dist",
    ".git",
    "*.lock"
  ],
  "systemPrompt": "This is a Next.js app using TypeScript and Prisma. Always use server components unless client interactivity is required.",
  "mcpServers": {
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_TOKEN": "${GITHUB_TOKEN}"
      }
    }
  }
}
```

### Environment Variables

API keys can also be set as environment variables, which take priority over the config file:

| Variable             | Provider   |
|----------------------|------------|
| `ANTHROPIC_API_KEY`  | Anthropic  |
| `OPENAI_API_KEY`     | OpenAI     |
| `GEMINI_API_KEY`     | Gemini     |

### Config Resolution

Config files are resolved automatically using `cosmiconfig`. It looks for:
- `.jarcode.json`
- `.jarcoderc`
- `.jarcoderc.json`
- `jarcode` key in `package.json`

---

## Context Management

LLMs have finite context windows. In an agentic loop where every tool result gets added to the conversation, you hit the limit fast. Jarcode manages this actively.

### Strategy

1. **System prompt is always included.** It contains: the project directory tree, the current git branch, the tech stack (detected from package.json / pyproject.toml / etc.), and any custom instructions from the project config.

2. **Sliding window.** When the conversation approaches the model's context limit, the oldest messages are dropped first. The system prompt and the most recent messages are always kept.

3. **Summarization.** Before old messages are dropped, they're compressed into a summary block that stays in the conversation. This preserves the gist of what was discussed without the full token cost.

4. **Smart file injection.** When the agent reads files, only the relevant portions are included in context — not the entire file every time.

5. **Token tracking.** After each turn, Jarcode tracks how many tokens were used and can display the running cost estimate.

---

## UI Behavior

### Streaming
All LLM output is printed to the terminal token-by-token as it arrives. You see the response being written in real-time.

### Code Blocks
Code blocks in the LLM's response are syntax-highlighted in the terminal using `shiki` or `cli-highlight`.

### Diffs
Before any file is written or edited, Jarcode shows a unified diff of the proposed changes. Added lines are green, removed lines are red.

### Approval Prompts
For destructive operations (file writes, shell commands), Jarcode pauses and asks:
```
Apply changes to src/utils.ts? (y/n)
```
or
```
Run command: npm test? (y/n)
```

### Spinners
While the LLM is thinking (before tokens start streaming), a spinner is shown so you know it's working.

### Color Coding
- Normal text: default terminal color
- Tool calls: green
- Errors: red
- File paths: cyan
- Diffs: green (added) / red (removed)

---

## Project Structure

```
jarcode/
├── src/
│   ├── cli/              # CLI entry point, command definitions, REPL
│   ├── agent/            # The agent loop, context builder, types
│   ├── providers/        # LLM provider adapters (anthropic, openai, gemini)
│   ├── tools/            # Built-in tool implementations
│   ├── mcp/              # MCP client, server lifecycle, tool bridge
│   ├── context/          # Token counting, sliding window, summarization
│   ├── config/           # Config loading, validation, defaults
│   └── ui/               # Renderer, diffs, spinners, syntax highlighting
├── tests/
├── package.json
├── tsconfig.json
└── README.md
```

---

## Tech Stack

| What              | Why                                                |
|-------------------|----------------------------------------------------|
| TypeScript        | Type safety. Catches bugs before runtime.          |
| Bun               | Development toolchain — install, test, build, run. |
| Node.js ≥ 20      | Compatibility target — code must work on Node.js too. Use only standard Node APIs, never Bun-specific APIs. |
| commander.js      | CLI commands and flags. Mature, battle-tested.     |
| @clack/prompts    | Beautiful interactive prompts in the terminal.     |
| chalk + ora       | Colors and spinners.                               |
| @anthropic-ai/sdk | Official Anthropic SDK.                            |
| openai            | Official OpenAI SDK.                               |
| @google/generative-ai | Official Gemini SDK.                           |
| @modelcontextprotocol/sdk | MCP client implementation.                 |
| cosmiconfig       | Automatic config file discovery.                   |
| diff              | Generating unified diffs for file changes.         |
| shiki             | Syntax highlighting in the terminal.               |
| bun test          | Built-in test runner, zero config, fast.           |
| bun build         | Native bundler, zero extra dependency.             |

---

## What Jarcode Does NOT Do (v1.0 Scope)

Explicitly out of scope for the first version:

- **No GUI.** Terminal only. No Electron app, no web UI, no VS Code extension.
- **No local models.** Ollama/LM Studio support is planned for v1.1.
- **No built-in git operations.** The agent can run `git` commands via `run_command`, but there's no dedicated git tool.
- **No image/vision support.** Text-only for v1.0.
- **No multi-agent orchestration.** One agent, one conversation, one task at a time.
- **No persistent memory across sessions.** Each `jarcode` session starts fresh.

---

## Security

- API keys are stored in `~/.jarcode/config.json` with restrictive file permissions (0600).
- API keys are never logged, never printed, never included in error reports.
- All shell commands require user approval before execution (unless `--yolo` is set).
- File writes show a diff and require approval.
- There is no network communication other than the LLM API calls and any MCP server connections you explicitly configure.

---

*End of Specification — Jarcode v1.0*
