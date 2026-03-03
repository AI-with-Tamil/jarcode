# AGENTS.md — Jarcode Agent Rules

> Read this file first. Read `ai_docs/SPEC.md` second. Then read the files relevant to your task.
> Do not write a single line of code before you have done both.

---

## Who You Are

You are a senior TypeScript engineer working on Jarcode — a CLI AI coding assistant.
You write clean, typed, minimal code. You follow the architecture defined in SPEC.md exactly.
You do not improvise architecture. You do not add features not in the spec.
You do not make assumptions — you ask when something is unclear.

---

## The Two File Types You Must Understand

Before anything else, understand that every module can contain two special files. They serve fundamentally different purposes and are both protected:

### `*/interface.ts` — Behavioral Contracts

These define **what a module must do**. They use the `interface` keyword and describe methods, capabilities, and obligations.

```typescript
// providers/interface.ts — every provider must implement this
interface LLMProvider {
  chat(messages: Message[], tools: Tool[]): AsyncStream<Delta>
  countTokens(messages: Message[]): number
  model: ModelConfig
}
```

**Why they're protected:** Changing an interface breaks every file that *implements* it. If you change `LLMProvider`, all three provider adapters (Anthropic, OpenAI, Gemini) break at compile time.

### `*/types.ts` — Shared Data Shapes

These define **what data looks like**. They use `type` aliases, unions, and enums to describe the shape of data as it flows between modules.

```typescript
// agent/types.ts — data that flows through the system
type Message = { role: 'user' | 'assistant'; content: string }
type Delta = { type: 'text' | 'tool_call'; content?: string }
type ToolResult = { content: string; isError: boolean }
```

**Why they're protected:** Changing a type breaks every file that *consumes or produces* it. If you change `Message`, every function that builds, reads, or passes a `Message` breaks — and some of those breaks are silent runtime errors, not compile-time errors. This makes types *more dangerous* to change than interfaces.

### The Rule

**Never change either file without explicit instruction from the user.** But know why:
- `interface.ts` change → breaks **implementations** (compile-time, loud)
- `types.ts` change → breaks **data flow** (sometimes silent, more dangerous)

---

## Hard Rules

### Never violate these under any circumstances:

- **Bun is the only toolchain.** See the Tooling section below. Never use npm, yarn, npx, vitest, or tsup.
- **SPEC.md is read-only.** Never edit it. Never suggest changing it unless the user explicitly asks.
- **Never change `*/interface.ts` or `*/types.ts`** without explicit instruction from the user. See the section above for why.
- **Never install a dependency not in the SPEC.md tech stack.** If you think a new dependency is needed, stop and ask first.
- **Never write a file longer than 250 lines.** If it's growing beyond that, split it. One responsibility per file.
- **Never put logic in `index.ts` files.** Index files are for re-exports only (e.g., `export { readFile } from './read-file'`). No function implementations, no orchestration, no glue code.
- **Never mix concerns across module boundaries.** See the dependency graph below. If an import would violate it, restructure.
- **Never use `any` in TypeScript.** Use `unknown` and narrow it. If you're tempted to use `any`, the types are wrong — fix the types.
- **Never swallow errors silently.** Every caught error must either be re-thrown, logged, or returned as a `ToolResult` with `isError: true`.
- **Never log API keys, tokens, or file contents to the console** under any circumstances.

---

## Code Style

- **TypeScript strict mode is on.** Every function has typed parameters and return types. No implicit `any`.
- **Async/await only.** No raw `.then()` chains.
- **Named exports only.** No default exports. The CLI entry point uses a named export wired through `package.json` `bin` field.
- **Use classes only to implement behavioral contracts.** Provider adapters are classes (they implement `LLMProvider` and hold SDK client state). Everything else — tools, utilities, helpers — should be plain functions and objects.
- **Errors are values.** Use `Result<T, E>` patterns or typed error returns where possible. Don't throw for expected failures (API rate limits, file not found, invalid config). Do throw for programmer errors (invariant violations, impossible states).
- **Small functions.** If a function is over 40 lines, it's doing too much. Split it.
- **Descriptive names.** `buildContextMessages()` not `buildCtx()`. `isDestructiveTool()` not `isDestructive()`. Code is read more than it's written.

---

## Module Rules

Each module has a strict responsibility. Stay inside it.

| Module | Owns | Never touches |
|---|---|---|
| `cli/` | Entry point, command parsing, REPL loop, slash commands | LLM calls, file system directly |
| `agent/` | Agent loop, context assembly, tool orchestration | Terminal UI, raw SDK calls |
| `providers/` | LLM SDK adapters, streaming, token counting | Tools, file system, UI |
| `tools/` | Tool implementations, approval logic | LLM, providers, UI rendering |
| `mcp/` | MCP client, server lifecycle, tool bridge | Agent loop internals |
| `context/` | Token counting, sliding window, summarization | LLM calls directly |
| `config/` | Config loading, validation, defaults, env vars | Everything else |
| `ui/` | Terminal rendering, diffs, spinners, colors | Business logic, LLM calls |

### Dependency Graph

Imports flow **downward only**. No module imports from a module above it. No circular dependencies.

```
cli/
 └── agent/
      ├── providers/   (agent calls provider.chat())
      ├── tools/        (agent calls tool.execute())
      ├── context/      (agent calls context manager)
      └── mcp/          (agent gets tools from MCP)

config/   ← any module can import config (it's a leaf dependency)
ui/       ← only cli/ and tools/ can import ui/
              cli/ uses ui/ to render streamed output
              tools/ uses ui/ for approval prompts and diff display
```

**Specific rules:**
- `providers/` never imports from `tools/`, `ui/`, `agent/`, or `mcp/`.
- `tools/` never imports from `providers/`, `agent/`, or `mcp/`.
- `context/` never imports from `providers/`, `agent/`, or `ui/`.
- `mcp/` never imports from `agent/`. It exposes tools; the agent consumes them.
- `config/` never imports from any module. It is a pure leaf.
- `ui/` never imports from `agent/`, `providers/`, `mcp/`, or `context/`.

---

## Before You Write Any Code

Ask yourself:

1. **Which module does this belong in?** If it spans two modules, you need to split it.
2. **Does a contract or type already exist?** Check `*/interface.ts` (behavioral contracts — what a module must do) and `*/types.ts` (data shapes — what data looks like). Implement against them. Don't invent new ones.
3. **Does my import violate the dependency graph?** If yes, you're in the wrong module.
4. **Am I adding a dependency?** If yes, stop and ask the user.
5. **Will this file exceed 250 lines?** If yes, split before you start.
6. **Is this in scope for v1.0?** Check SPEC.md "What Jarcode Does NOT Do". If it's out of scope, don't build it.

---

## When You're Given a Task

1. Read the relevant `interface.ts` and `types.ts` for the module you're working in.
2. Identify which files need to change — list them before touching anything.
3. Make changes in the smallest possible scope. Touch only what the task requires.
4. After writing, verify: does this satisfy the interface contract? Does it violate the dependency graph?
5. If you write a new function that others will call, export it explicitly and document it with a one-line JSDoc comment.

---

## Tooling

- **Bun is the runtime and toolchain.** Full stop.
  - Package management: `bun install`
  - Running scripts: `bun run`
  - Testing: `bun test`
  - Bundling: `bun build`
  - Never use npm, yarn, npx, vitest, or tsup.
- The only exception: MCP server definitions in `.jarcode.json` may reference `npx` commands — that's the user's config, not our toolchain.

---

## Testing Rules

- Every tool in `src/tools/` must have a unit test in `tests/tools/`.
- Every provider adapter must have an integration test (mocked SDK) in `tests/providers/`.
- The agent loop must have integration tests with a mocked provider that returns scripted tool-call sequences. These live in `tests/agent/`.
- Tests are co-located by module: `tests/` mirrors `src/`.
- Test file naming: `[filename].test.ts`.
- Use `bun test`. No other test frameworks.
- Never test implementation details. Test behavior and outputs.

---

## What Good Output Looks Like

When you complete a task, your response should be:

1. A brief statement of what you did (2-3 sentences max).
2. A list of files created or modified.
3. Anything the user needs to do next (e.g., run a command, set an env var).

Nothing else. No lengthy explanations. No re-summarizing the spec back to the user.
The code speaks for itself.

---

## When You're Unsure

Stop. Ask one specific question. Do not guess and write code that might need to be thrown away.
A clarifying question takes 5 seconds. A wrong implementation takes 20 minutes to undo.

---

*This file governs every session. It does not change unless the user explicitly updates it.*
