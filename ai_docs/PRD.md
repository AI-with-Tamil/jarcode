# Product Requirements Document (PRD)
## **Jarcode** — An Open-Source, AI-Powered Coding Agent for the Terminal

---

> **Version:** 1.0 Draft  
> **Date:** March 2, 2026  
> **Author:** Tamil  
> **Status:** Draft — Ready for Review

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Problem Statement](#2-problem-statement)
3. [Target Users](#3-target-users)
4. [Product Vision & Goals](#4-product-vision--goals)
5. [Competitive Landscape](#5-competitive-landscape)
6. [Core Concepts & Architecture](#6-core-concepts--architecture)
7. [Functional Requirements](#7-functional-requirements)
8. [Non-Functional Requirements](#8-non-functional-requirements)
9. [User Flows](#9-user-flows)
10. [Technical Architecture](#10-technical-architecture)
11. [Tech Stack](#11-tech-stack)
12. [Phased Delivery Plan](#12-phased-delivery-plan)
13. [Success Metrics](#13-success-metrics)
14. [Risks & Mitigations](#14-risks--mitigations)
15. [Open Questions](#15-open-questions)

---

## 1. Executive Summary

**Jarcode** is an open-source, terminal-native AI coding assistant that brings agentic AI capabilities directly into a developer's workflow. It supports **multiple LLM providers** (Anthropic, OpenAI, Google Gemini), executes an **autonomous agent loop** with real-world tool use (file operations, shell commands, code search), and is **extensible via the Model Context Protocol (MCP)**.

Unlike closed-source tools that lock developers into a single model or vendor, Jarcode gives developers **full control** — they choose their provider, bring their own API keys, extend with custom MCP servers, and operate entirely from the terminal where they're already productive.

> [!IMPORTANT]
> **Core Thesis:** The best AI coding assistant is the one that meets developers where they already work — the terminal — with the flexibility to use any model, any tool, and any workflow.

---

## 2. Problem Statement

### The Pain

Developers in 2026 face a fragmented landscape of AI coding tools:

| Pain Point | Description |
|---|---|
| **Vendor Lock-in** | Most tools (Claude Code, Codex CLI) are tightly coupled to a single LLM provider. Switching models means switching tools entirely. |
| **Context Loss** | GUI-based assistants require constant copy-pasting between IDE and chat. Terminal developers lose flow when forced into browser-based interfaces. |
| **Limited Extensibility** | Closed tools decide which integrations exist. Developers can't plug in their own databases, internal APIs, or custom tooling. |
| **Cost Opacity** | Subscription-based tools hide actual token usage costs. Developers can't optimize spend based on task complexity. |
| **Workflow Disruption** | Switching between terminal and AI assistant breaks the development flow, especially for CLI-first developers. |

### The Opportunity

The MCP standard (now widely adopted by Anthropic, OpenAI, Google, and Microsoft) creates a **universal integration layer** for AI tools. An open-source CLI that speaks MCP natively can become the **hub** that connects any model to any tool — a true "developer's Swiss Army knife."

---

## 3. Target Users

### Primary Persona: **The Terminal-First Developer**

```
Name:       Alex
Role:       Senior Software Engineer
Workflow:   tmux + neovim + git CLI
Pain:       "I want AI help without leaving my terminal"
Desire:     A conversational coding partner that understands my repo
```

### Secondary Personas

| Persona | Key Need |
|---|---|
| **OSS Contributors** | An extensible tool they can customize and contribute to |
| **Cost-Conscious Developers** | Pay-per-token with their own API keys — no subscriptions |
| **Privacy-Focused Teams** | No vendor cloud — option to use local models via Ollama |
| **DevOps Engineers** | AI assistance for infrastructure scripts, debugging, and ops tasks |
| **Educators & Students** | Learn AI coding workflows with a transparent, open-source tool |

---

## 4. Product Vision & Goals

### Vision Statement

> *"To be the open, extensible terminal that makes every developer 10× more productive by connecting the best AI models to the tools they already use."*

### Goals for v1.0

| # | Goal | Measurable Target |
|---|---|---|
| G1 | **Multi-provider LLM support** | Ship with Anthropic, OpenAI, and Gemini working out-of-the-box |
| G2 | **Agentic loop with tool use** | Agent can autonomously read, write, edit files, and run commands |
| G3 | **MCP-native extensibility** | Users can connect any MCP server and have tools auto-discovered |
| G4 | **Streaming-first UX** | All responses stream token-by-token to the terminal |
| G5 | **Developer trust & control** | All destructive actions require user approval by default |
| G6 | **Ship as npm package** | `npx jarcode` should work from day one |

---

## 5. Competitive Landscape

```mermaid
quadrantChart
    title Competitive Positioning
    x-axis "Closed/Proprietary" --> "Open/Extensible"
    y-axis "Single Model" --> "Multi-Model"
    quadrant-1 "Target Zone"
    quadrant-2 "Good but Locked"
    quadrant-3 "Legacy"
    quadrant-4 "Fragmented"
    "Claude Code": [0.2, 0.25]
    "Codex CLI": [0.3, 0.2]
    "Aider": [0.7, 0.75]
    "Jarcode": [0.85, 0.9]
    "Cursor": [0.3, 0.5]
    "GitHub Copilot": [0.25, 0.4]
```

### Competitive Analysis

| Feature | Claude Code | Codex CLI | Aider | **Jarcode** |
|---|---|---|---|---|
| **Open Source** | ❌ | Partial | ✅ | ✅ |
| **Multi-Model** | ❌ (Anthropic only) | ❌ (OpenAI only) | ✅ | ✅ |
| **MCP Support** | ✅ | ❌ | ❌ | ✅ (Native) |
| **Streaming** | ✅ | ✅ | ✅ | ✅ |
| **Agentic Loop** | ✅ | ✅ | Partial | ✅ |
| **Context Mgmt** | ✅ (built-in) | Basic | Good | ✅ (Configurable) |
| **Cost Model** | Subscription | Subscription/API | API keys | API keys only |
| **Extensibility** | Low | Low | Medium | **High (MCP)** |
| **Git-Native** | ✅ | ✅ | ✅ | ✅ |
| **Local Models** | ❌ | ❌ | ✅ (Ollama) | ✅ (Planned) |

### Differentiation Strategy

> [!TIP]
> Jarcode wins by being the **only tool** that is simultaneously:
> 1. Fully open-source
> 2. Multi-provider from day one
> 3. MCP-native for unlimited extensibility
> 4. Pay-per-use with your own API keys

---

## 6. Core Concepts & Architecture

### 6.1 High-Level Architecture

```mermaid
graph TB
    subgraph "User Layer"
        CLI["CLI Interface<br/>(commander.js)"]
        UI["Terminal UI<br/>(@clack/prompts + chalk)"]
    end

    subgraph "Agent Core"
        LOOP["Agent Loop<br/>(Orchestrator)"]
        CTX["Context Manager<br/>(Token counting, summarization)"]
    end

    subgraph "Provider Layer"
        PA["Anthropic<br/>Adapter"]
        PO["OpenAI<br/>Adapter"]
        PG["Gemini<br/>Adapter"]
    end

    subgraph "Tool Layer"
        MCP_CLIENT["MCP Client"]
        BUILTIN["Built-in Tools"]
        EXTERNAL["External MCP Servers"]
    end

    subgraph "Config Layer"
        UC["User Config<br/>(~/.jarcode/)"]
        PC["Project Config<br/>(.jarcode.json)"]
    end

    CLI --> LOOP
    UI --> LOOP
    LOOP --> CTX
    LOOP --> PA & PO & PG
    LOOP --> MCP_CLIENT
    MCP_CLIENT --> BUILTIN
    MCP_CLIENT --> EXTERNAL
    LOOP --> UC & PC

    style CLI fill:#6366f1,color:#fff
    style LOOP fill:#f59e0b,color:#000
    style MCP_CLIENT fill:#10b981,color:#fff
```

### 6.2 The Agent Loop (Core Algorithm)

```mermaid
flowchart TD
    A["👤 User Input"] --> B["📋 Build Context"]
    B --> C["🤖 Call LLM with Tools"]
    C --> D["📡 Stream Response"]
    D --> E{"🔧 Tool Call<br/>Requested?"}
    E -- Yes --> F["⚙️ Execute Tool"]
    F --> G["📤 Feed Result Back"]
    G --> C
    E -- No --> H["✅ Done — Await Input"]
    H --> A

    style A fill:#6366f1,color:#fff
    style C fill:#f59e0b,color:#000
    style F fill:#10b981,color:#fff
    style H fill:#6366f1,color:#fff
```

### 6.3 Key Architectural Principles

| Principle | Implementation |
|---|---|
| **Provider Agnosticism** | All LLM interactions go through a unified `LLMProvider` interface |
| **Tool Extensibility** | All tools (built-in and external) are MCP-compliant |
| **Stream Everything** | Responses, tool outputs, and diffs are streamed — never buffered |
| **Safe by Default** | Destructive actions require user approval. `--yolo` flag to override |
| **Config Layering** | User defaults → Project overrides → CLI flags (highest priority) |

---

## 7. Functional Requirements

### FR-1: Provider Abstraction Layer

| ID | Requirement | Priority |
|---|---|---|
| FR-1.1 | Unified `LLMProvider` interface with `chat()`, `countTokens()`, and `model` config | P0 |
| FR-1.2 | Anthropic adapter using `@anthropic-ai/sdk` | P0 |
| FR-1.3 | OpenAI adapter using `openai` SDK | P0 |
| FR-1.4 | Gemini adapter using `@google/generative-ai` | P0 |
| FR-1.5 | `chat()` must return an `AsyncStream<Delta>` for streaming | P0 |
| FR-1.6 | Provider selection via config or CLI flag (`--provider anthropic`) | P0 |
| FR-1.7 | Model selection via config or CLI flag (`--model claude-sonnet-4`) | P0 |
| FR-1.8 | Graceful error handling for API failures (rate limits, auth errors) | P0 |
| FR-1.9 | Support for custom/local providers (Ollama, LM Studio) | P2 |

**Provider Interface Contract:**

```typescript
interface LLMProvider {
  chat(messages: Message[], tools: Tool[]): AsyncStream<Delta>
  countTokens(messages: Message[]): number
  model: ModelConfig
}

interface ModelConfig {
  id: string
  provider: 'anthropic' | 'openai' | 'gemini'
  maxContextTokens: number
  maxOutputTokens: number
  supportsStreaming: boolean
  supportsToolUse: boolean
}

interface Delta {
  type: 'text' | 'tool_call_start' | 'tool_call_delta' | 'tool_call_end' | 'error'
  content?: string
  toolCall?: ToolCallDelta
}
```

---

### FR-2: Agent Loop (Orchestrator)

| ID | Requirement | Priority |
|---|---|---|
| FR-2.1 | Accept user input and build a context payload (messages + system prompt + tools) | P0 |
| FR-2.2 | Send context to the selected LLM provider and stream responses | P0 |
| FR-2.3 | Detect tool call requests in the LLM response | P0 |
| FR-2.4 | Execute requested tools and feed results back into the conversation | P0 |
| FR-2.5 | Loop until the LLM produces a final text response (no more tool calls) | P0 |
| FR-2.6 | Cap maximum tool calls per turn (configurable, default: 25) | P0 |
| FR-2.7 | Support cancellation via `Ctrl+C` (graceful mid-stream abort) | P0 |
| FR-2.8 | Maintain conversation history across turns within a session | P0 |
| FR-2.9 | Support `/commands` for session control (`/clear`, `/model`, `/help`, `/cost`) | P1 |

---

### FR-3: Built-in Tools

| ID | Tool | Description | Priority |
|---|---|---|---|
| FR-3.1 | `read_file` | Read file contents, with optional line ranges | P0 |
| FR-3.2 | `write_file` | Create or overwrite a file (with diff preview + approval) | P0 |
| FR-3.3 | `edit_file` | Surgical search-and-replace edits (safer than full rewrite) | P0 |
| FR-3.4 | `run_command` | Execute a shell command and capture stdout/stderr (with approval) | P0 |
| FR-3.5 | `list_dir` | List directory contents recursively or at a specific depth | P0 |
| FR-3.6 | `search_code` | Ripgrep-powered code search across the project | P0 |
| FR-3.7 | `web_fetch` | Fetch a URL and extract meaningful content (docs, error pages) | P1 |

**Tool Interface Contract:**

```typescript
interface Tool {
  name: string
  description: string
  inputSchema: JSONSchema7
  execute(input: unknown): Promise<ToolResult>
}

interface ToolResult {
  content: string
  isError: boolean
  metadata?: Record<string, unknown>
}
```

> [!NOTE]
> All built-in tools should be MCP-compliant so they can also be exposed as an MCP server for other clients to consume.

---

### FR-4: MCP Client Integration

| ID | Requirement | Priority |
|---|---|---|
| FR-4.1 | Implement MCP client using `@modelcontextprotocol/sdk` | P0 |
| FR-4.2 | Connect to MCP servers defined in project config (`.jarcode.json`) | P0 |
| FR-4.3 | Auto-discover tools from connected MCP servers at startup | P0 |
| FR-4.4 | Merge discovered tools with built-in tools into a unified registry | P0 |
| FR-4.5 | Support both `stdio` and `sse` MCP transport types | P1 |
| FR-4.6 | Support MCP server lifecycle management (start/stop/restart) | P1 |
| FR-4.7 | Support MCP resources (read-only data from servers) | P2 |
| FR-4.8 | Support MCP prompts (server-defined prompt templates) | P2 |

**MCP Configuration Example:**

```json
{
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

---

### FR-5: Context Management

| ID | Requirement | Priority |
|---|---|---|
| FR-5.1 | Track token usage per message using the provider's tokenizer | P0 |
| FR-5.2 | Implement sliding window — drop oldest messages when near context limit | P0 |
| FR-5.3 | Always include system prompt (project tree, active context, tech stack, git info) | P0 |
| FR-5.4 | Summarize dropped conversation history into a compressed summary block | P1 |
| FR-5.5 | Smart file injection — only include files relevant to the current task | P1 |
| FR-5.6 | Display token usage / cost estimates after each turn | P1 |

---

### FR-6: Configuration System

| ID | Requirement | Priority |
|---|---|---|
| FR-6.1 | **User config** at `~/.jarcode/config.json` — API keys, default provider/model | P0 |
| FR-6.2 | **Project config** at `.jarcode.json` in repo root — MCP servers, ignored paths, system prompt additions | P0 |
| FR-6.3 | CLI flags override all config (`--provider`, `--model`, `--yolo`) | P0 |
| FR-6.4 | Use `cosmiconfig` for automatic project config resolution | P0 |
| FR-6.5 | `jarcode init` command to set up API keys interactively | P1 |
| FR-6.6 | Support environment variables for API keys (`ANTHROPIC_API_KEY`, etc.) | P0 |

**Config Precedence (lowest → highest):**

```
Default Values → User Config → Project Config → Environment Variables → CLI Flags
```

---

### FR-7: Terminal UI

| ID | Requirement | Priority |
|---|---|---|
| FR-7.1 | Stream LLM output token-by-token to the terminal | P0 |
| FR-7.2 | Syntax highlighting for code blocks using `shiki` or `cli-highlight` | P0 |
| FR-7.3 | Show a diff preview before writing/editing files (approval prompt) | P0 |
| FR-7.4 | Show an approval prompt before executing shell commands | P0 |
| FR-7.5 | Spinner/progress indicator during LLM thinking | P0 |
| FR-7.6 | Color-coded output: tool calls (green), errors (red), LLM text (default) | P0 |
| FR-7.7 | `--yolo` flag to auto-approve all actions | P1 |
| FR-7.8 | Markdown rendering in terminal (bold, italic, headers, lists) | P1 |
| FR-7.9 | Session cost tracker displayed in status bar | P2 |

---

### FR-8: CLI Commands & Flags

| Command | Description | Priority |
|---|---|---|
| `jarcode` | Start interactive REPL session | P0 |
| `jarcode "prompt"` | One-shot mode — execute a single prompt and exit | P0 |
| `jarcode init` | Interactive setup wizard (API keys, provider selection) | P1 |
| `jarcode config` | View/edit configuration | P1 |

| Flag | Description | Default |
|---|---|---|
| `--provider` | LLM provider to use | From config |
| `--model` | Specific model to use | From config |
| `--yolo` | Auto-approve all tool executions | `false` |
| `--max-turns` | Maximum tool call iterations per turn | `25` |
| `--verbose` | Show detailed tool execution logs | `false` |
| `--no-mcp` | Disable MCP server connections | `false` |

---

## 8. Non-Functional Requirements

| Category | Requirement | Target |
|---|---|---|
| **Performance** | Time to first streamed token | < 2s (excluding network latency) |
| **Performance** | Tool execution overhead | < 100ms per tool call |
| **Reliability** | Graceful handling of API rate limits | Exponential backoff + user notification |
| **Reliability** | Clean recovery from mid-stream errors | Resume or restart turn, never corrupt state |
| **Security** | API keys never logged or exposed | Keys stored in user config with 0600 permissions |
| **Security** | Shell command sandboxing | All commands require approval (default) |
| **Usability** | Zero-config startup | `npx jarcode` with just an API key env var should work |
| **Usability** | Supports all major terminals | iTerm2, Terminal.app, Windows Terminal, Alacritty, Warp, tmux |
| **Compatibility** | Node.js version | ≥ 20.x LTS |
| **Compatibility** | Operating Systems | macOS, Linux, Windows (WSL recommended) |
| **Distribution** | npm package size | < 5MB (without optional deps) |

---

## 9. User Flows

### Flow 1: First-Time Setup

```mermaid
sequenceDiagram
    participant U as Developer
    participant CLI as Jarcode CLI
    participant FS as File System

    U->>CLI: npx jarcode init
    CLI->>U: "Welcome! Choose your default provider"
    U->>CLI: Selects "Anthropic"
    CLI->>U: "Enter your Anthropic API key"
    U->>CLI: Pastes API key
    CLI->>FS: Writes ~/.jarcode/config.json
    CLI->>U: "✅ Setup complete! Run 'jarcode' to start"
```

### Flow 2: Interactive Coding Session

```mermaid
sequenceDiagram
    participant U as Developer
    participant CLI as Jarcode CLI
    participant LLM as LLM Provider
    participant FS as File System

    U->>CLI: jarcode
    CLI->>CLI: Load config, connect MCP servers
    CLI->>U: "🚀 Jarcode ready. What would you like to do?"

    U->>CLI: "Add input validation to the login form"
    CLI->>CLI: Build context (system prompt + project tree + history)
    CLI->>LLM: Send messages + tools
    LLM-->>CLI: Stream: "I'll look at your login form..."
    CLI-->>U: Display streamed text

    LLM-->>CLI: Tool call: read_file("src/login.tsx")
    CLI->>FS: Read file
    FS-->>CLI: File contents
    CLI->>LLM: Tool result

    LLM-->>CLI: Tool call: edit_file(...)
    CLI->>U: "📝 Proposed changes to src/login.tsx: [diff]"
    CLI->>U: "Apply changes? (y/n)"
    U->>CLI: "y"
    CLI->>FS: Write changes
    CLI->>LLM: Tool result: "File updated successfully"

    LLM-->>CLI: "✅ I've added email and password validation..."
    CLI-->>U: Display final response
```

### Flow 3: One-Shot Command

```
$ jarcode "find and fix all TypeScript errors in this project" --yolo
🔍 Scanning project for TypeScript errors...
⚙️  Running: npx tsc --noEmit
📝 Fixing src/utils.ts (line 42): Type 'string' is not assignable to 'number'
📝 Fixing src/api.ts (line 87): Property 'data' does not exist on type 'Response'
✅ Fixed 2 TypeScript errors across 2 files.
```

---

## 10. Technical Architecture

### 10.1 Project Structure

```
jarcode/
├── src/
│   ├── cli/              # Entry points, commands, argument parsing
│   │   ├── index.ts          # Main entry point
│   │   ├── commands/         # commander.js command definitions
│   │   └── repl.ts           # Interactive REPL loop
│   │
│   ├── agent/            # Core agent loop & orchestration
│   │   ├── loop.ts           # The agentic loop
│   │   ├── context.ts        # Context builder
│   │   └── types.ts          # Message, Delta, ToolCall types
│   │
│   ├── providers/        # LLM provider adapters
│   │   ├── interface.ts      # LLMProvider interface
│   │   ├── anthropic.ts      # Anthropic adapter
│   │   ├── openai.ts         # OpenAI adapter
│   │   ├── gemini.ts         # Gemini adapter
│   │   └── registry.ts       # Provider registry & factory
│   │
│   ├── tools/            # Built-in tool implementations
│   │   ├── interface.ts      # Tool interface
│   │   ├── read-file.ts
│   │   ├── write-file.ts
│   │   ├── edit-file.ts
│   │   ├── run-command.ts
│   │   ├── list-dir.ts
│   │   ├── search-code.ts
│   │   ├── web-fetch.ts
│   │   └── registry.ts       # Built-in tool registry
│   │
│   ├── mcp/              # MCP client layer
│   │   ├── client.ts         # MCP client wrapper
│   │   ├── manager.ts        # MCP server lifecycle management
│   │   └── bridge.ts         # Bridge MCP tools → unified Tool interface
│   │
│   ├── context/          # Context window management
│   │   ├── manager.ts        # Token counting & windowing
│   │   ├── summarizer.ts     # Conversation summarization
│   │   └── system-prompt.ts  # Dynamic system prompt builder
│   │
│   ├── config/           # Configuration system
│   │   ├── loader.ts         # Config resolution (cosmiconfig)
│   │   ├── schema.ts         # Config validation schemas
│   │   └── defaults.ts       # Default config values
│   │
│   └── ui/               # Terminal rendering
│       ├── renderer.ts       # Main output renderer
│       ├── diff.ts           # Diff display
│       ├── spinner.ts        # Loading indicators
│       ├── highlight.ts      # Syntax highlighting
│       └── prompt.ts         # Approval prompts
│
├── tests/                # Test suite (vitest)
│   ├── unit/
│   ├── integration/
│   └── fixtures/
│
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

### 10.2 Data Flow

```mermaid
flowchart LR
    subgraph Input
        USER["User Input"]
        CONFIG["Config"]
        MCP_S["MCP Servers"]
    end

    subgraph Processing
        CONTEXT["Context<br/>Builder"]
        AGENT["Agent<br/>Loop"]
        TOOLS["Tool<br/>Executor"]
    end

    subgraph Output
        STREAM["Streamed<br/>Response"]
        FILES["File<br/>Changes"]
        SHELL["Shell<br/>Output"]
    end

    USER --> CONTEXT
    CONFIG --> CONTEXT
    MCP_S -->|Tool Discovery| AGENT
    CONTEXT --> AGENT
    AGENT -->|LLM Call| STREAM
    AGENT -->|Tool Call| TOOLS
    TOOLS --> FILES
    TOOLS --> SHELL
    TOOLS -->|Result| AGENT

    style AGENT fill:#f59e0b,color:#000
    style TOOLS fill:#10b981,color:#fff
```

---

## 11. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Language** | TypeScript 5.x | Type safety, modern JS features |
| **Runtime** | Node.js ≥ 20 | Async I/O, npm ecosystem |
| **CLI Framework** | `commander.js` | Commands, flags, argument parsing |
| **Terminal UI** | `@clack/prompts` | Interactive prompts, spinners |
| **Styling** | `chalk` + `ora` | Colors, spinners, formatting |
| **LLM: Anthropic** | `@anthropic-ai/sdk` | Claude models |
| **LLM: OpenAI** | `openai` | GPT models |
| **LLM: Gemini** | `@google/generative-ai` | Gemini models |
| **MCP** | `@modelcontextprotocol/sdk` | MCP client protocol |
| **Config** | `cosmiconfig` | Config file resolution |
| **Code Search** | `ripgrep` (via child_process) | Fast code search |
| **Syntax Highlight** | `shiki` or `cli-highlight` | Terminal code highlighting |
| **Diff** | `diff` (npm package) | Unified diff generation |
| **Testing** | `vitest` | Unit and integration tests |
| **Build** | `tsup` or `esbuild` | Fast TypeScript bundling |
| **Distribution** | npm + optional `bun` binary | Package distribution |

---

## 12. Phased Delivery Plan

### Phase 1: Foundation (Weeks 1–3) — **"It Talks"**

> Goal: Get all three LLM providers streaming responses through a unified interface.

| Task | Deliverable |
|---|---|
| Set up project scaffolding | TypeScript, ESLint, Vitest, tsconfig |
| Define `LLMProvider` interface | `src/providers/interface.ts` |
| Implement Anthropic adapter | Streaming chat with tool support |
| Implement OpenAI adapter | Streaming chat with tool support |
| Implement Gemini adapter | Streaming chat with tool support |
| Build basic REPL | Input → LLM → streamed output (no tools) |
| Config loader | API keys from env vars and config file |

**Exit Criteria:** User can have a streaming conversation with any of the three providers from the terminal.

---

### Phase 2: Tools (Weeks 4–6) — **"It Acts"**

> Goal: The agent can read, write, and modify code autonomously.

| Task | Deliverable |
|---|---|
| Define `Tool` interface | JSON Schema + executor pattern |
| Implement `read_file` | File reading with line ranges |
| Implement `write_file` | File creation with diff preview |
| Implement `edit_file` | Search-and-replace with diff |
| Implement `run_command` | Shell execution with approval |
| Implement `list_dir` | Directory listing |
| Implement `search_code` | Ripgrep integration |
| Wire agent loop | Tool calls → execution → result feedback → loop |
| Approval system | Diff previews and command approval prompts |

**Exit Criteria:** Agent can autonomously complete a multi-step coding task (e.g., "add a new endpoint to this Express app").

---

### Phase 3: MCP (Weeks 7–8) — **"It Extends"**

> Goal: Users can plug in external MCP servers and the agent auto-discovers their tools.

| Task | Deliverable |
|---|---|
| MCP client implementation | Connect, list tools, call tools |
| MCP server lifecycle | Start/stop servers defined in config |
| Tool registry merge | Unified registry of built-in + MCP tools |
| Config for MCP | `mcpServers` section in `.jarcode.json` |
| Test with reference servers | Filesystem, GitHub MCP servers |

**Exit Criteria:** User can configure a GitHub MCP server and have the agent use it to search issues, read PRs, etc.

---

### Phase 4: Intelligence (Weeks 9–10) — **"It Remembers"**

> Goal: Smart context management prevents token waste and maintains coherence.

| Task | Deliverable |
|---|---|
| Token counting per provider | Accurate token tracking |
| Sliding window | Auto-drop oldest messages near limit |
| Dynamic system prompt | Project tree, git branch, tech stack |
| Conversation summarization | Compress old turns into summary blocks |
| Cost tracking | Display token usage and estimated cost |

**Exit Criteria:** Agent maintains coherence over long sessions (50+ turns) without exceeding context limits.

---

### Phase 5: Polish (Weeks 11–12) — **"It Shines"**

> Goal: Premium terminal experience that delights developers.

| Task | Deliverable |
|---|---|
| Syntax highlighting | Code blocks rendered with colors |
| Markdown rendering | Headers, bold, italic, lists in terminal |
| `jarcode init` wizard | Interactive first-time setup |
| Session commands | `/clear`, `/model`, `/help`, `/cost` |
| One-shot mode | `jarcode "prompt"` for single commands |
| Error handling polish | Graceful failures, helpful error messages |
| README & docs | Comprehensive documentation |
| npm publish | `npx jarcode` works |

**Exit Criteria:** Tool is npm-published, documented, and ready for public use.

---

## 13. Success Metrics

### Launch Metrics (First 3 Months)

| Metric | Target |
|---|---|
| GitHub Stars | 1,000+ |
| npm Weekly Downloads | 500+ |
| Active Contributors | 10+ |
| Issues Closed / Opened Ratio | > 0.7 |
| Average Session Length | > 5 turns |

### Quality Metrics

| Metric | Target |
|---|---|
| Test Coverage | > 80% |
| Time to First Token | < 2 seconds |
| Crash Rate | < 1% of sessions |
| User-Reported Bugs (P0) | < 5 open at any time |

### User Satisfaction

| Signal | Measurement |
|---|---|
| Task Completion Rate | Agent successfully completes > 70% of requested tasks |
| Approval Override Rate | Users override < 5% of agent suggestions |
| Repeat Usage | > 50% of users return within 7 days |

---

## 14. Risks & Mitigations

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| **Provider API breaking changes** | High | Medium | Abstract behind interface; pin SDK versions; integration tests |
| **MCP spec instability** | Medium | Low | MCP is now stable (2025 spec); pin protocol version |
| **Token cost surprises** | Medium | High | Cost tracking, configurable limits, warnings at thresholds |
| **Security of shell execution** | High | Medium | Approval prompts by default; sandboxing; warning for destructive commands |
| **Context window limits** | Medium | High | Sliding window + summarization; smart file injection |
| **Competition from funded tools** | Medium | High | Focus on openness & extensibility — features funded tools can't/won't ship |
| **Scope creep** | High | High | Strict phase gating; MVP-first mentality |

> [!WARNING]
> The biggest technical risk is **context management**. Token windows fill up fast in agentic loops where every tool result is added to context. Robust summarization and smart file injection are critical to maintaining coherence over long sessions.

---

## 15. Open Questions

| # | Question | Impact | Status |
|---|---|---|---|
| 1 | Should we support Ollama / local models in v1.0 or defer to v1.1? | High — privacy-focused users | 🟡 Tentatively deferred to v1.1 |
| 2 | Should built-in tools be exposed as their own MCP server? | Medium — architecture purity | 🟡 Leaning yes |
| 3 | Do we need a web UI or VS Code extension in the future? | Low for v1 — terminal first | 🟢 Deferred |
| 4 | Should we support prompt caching (Anthropic feature) for cost reduction? | Medium — cost savings | 🟡 Research needed |
| 5 | How do we handle large file edits that exceed token limits? | High — UX | 🔴 Needs design |
| 6 | Should we support multi-file atomic commits (all-or-nothing writes)? | Medium — reliability | 🟡 Tentatively yes |
| 7 | License choice: MIT vs. Apache 2.0? | Low — community preference | 🟡 Leaning MIT |
| 8 | Should `jarcode` support a plugin system beyond MCP? | Medium — extensibility | 🟡 MCP-first, evaluate later |

---

> [!NOTE]
> This PRD is a living document. It should be updated as decisions are made on open questions, user feedback is collected, and the competitive landscape evolves.

---

*End of PRD v1.0 — Jarcode*
