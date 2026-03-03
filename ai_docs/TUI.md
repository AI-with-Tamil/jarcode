# Jarcode TUI Direction

This document defines the terminal UI direction for Jarcode.
It is focused on implementation direction and flow.
It should be read together with `ai_docs/TUI_LOOK.md`, which defines the visual target.

If the two documents overlap:
- `TUI_LOOK.md` owns visual intent
- `TUI.md` owns interaction and implementation direction

---

## Goals

- Make Jarcode feel like a native terminal coding workspace.
- Keep the interface familiar to users of modern terminal coding assistants.
- Show agent progress clearly while preserving a fast text-first workflow.
- Keep destructive actions reviewable inline.
- Avoid unnecessary visual noise.

---

## Design Principles

- Terminal-first:
  - The interface should feel like it belongs in a developer terminal, not like a web chat copied into a shell.
- Stable layout:
  - Important interface regions should stay in fixed positions where possible.
- Fast scanning:
  - Users should be able to immediately distinguish user messages, assistant output, tool activity, approvals, and errors.
- Inline agent workflow:
  - Tool calls, approvals, diffs, and results should appear as part of the working session, not as disconnected screens.
- Minimal chrome:
  - Use borders, color, and emphasis sparingly.
- Safe by default:
  - Approval and diff review must be obvious and hard to miss.

---

## Layout Model

The TUI uses three primary regions.

### 1. Header

Purpose:
- Show high-level session context without taking much vertical space.

Content:
- current working directory
- active provider and model
- MCP connection summary (format: `MCP: 2 connected` or `MCP: github ✓, jira ✗` when 3 or fewer servers)
- approval mode: `YOLO` when `--yolo` is set, otherwise `SAFE`

Behavior:
- fixed at the top
- one or two lines maximum
- compact and muted

Notes:
- git branch display is optional. When shown, it is obtained by running `git rev-parse --abbrev-ref HEAD` in the UI layer at session start. This is a UI concern, not a context-management dependency. If the command fails (not a git repo), omit the field silently.

### 2. Main Transcript

Purpose:
- Hold the conversation and all agent activity.

Content:
- user prompts
- assistant streamed responses
- tool lifecycle events
- approval requests
- diff previews
- tool results
- errors and warnings

Behavior:
- scrollable
- newest content appended at the bottom
- assistant output streams into the active transcript row
- tool actions appear as compact structured events

### 3. Footer / Input Area

Purpose:
- Provide a stable place for interaction and status.

Content:
- a fixed bottom input box
- exactly one editable input row
- optional compact status content outside the input row

The preferred input box shape is:

```text
────────────────────────
jarcode> 
────────────────────────
```

User input happens only in the middle row.
All assistant activity, tool events, approval blocks, and streamed output render above this box.

Behavior:
- fixed at the bottom
- always visible while idle
- remains fixed during streaming
- does not move when transcript content grows

---

## Transcript Rendering

### User Messages

- Render as clearly separated prompt blocks.
- Use a consistent prefix marker (e.g., bold `>` or `❯`).
- Keep them visually stronger than tool events.

### Assistant Messages

- Stream token-by-token into the active assistant block.
- Preserve readable wrapping within the terminal width.
- Add a clean break after completion.

### Code Blocks

Code blocks in streamed assistant responses should be syntax-highlighted using `shiki`.

Behavior:
- During streaming, render code block content as plain text.
- After the closing fence is received, re-render the complete block with syntax highlighting.
- This avoids blocking the stream on async highlighting while still delivering colored output.

### Tool Events

Tool events should be compact, single-line rows rather than large paragraphs.

Full event row format: `⟡ tool_name  action summary  state`

Action summary per tool:

| Tool | Action Summary | Example |
|------|---------------|---------|
| `read_file` | file path | `src/config/loader.ts` |
| `write_file` | file path | `src/ui/spinner.ts` |
| `edit_file` | file path | `src/agent/loop.ts` |
| `run_command` | command string (truncated to 60 chars) | `bun test` |
| `list_dir` | directory path | `src/tools/` |
| `search_code` | search pattern | `"createProvider"` |
| `web_fetch` | URL hostname | `docs.anthropic.com` |
| MCP tools | first argument value or tool name | `github__list_issues` |

State labels:
- `running` — tool is executing
- `waiting` — blocked on user approval
- `done` — completed successfully
- `denied` — user denied approval
- `failed` — tool returned an error
- `cancelled` — interrupted by user

Two-phase rendering:

The action summary depends on fully parsed tool arguments, but the provider delta that starts a tool call only contains the tool name. Arguments stream in incrementally and are only reliably available after `tool_call_end`. Therefore tool event rows render in two phases:

1. **On `tool_call_start`:** render `⟡ tool_name  …  running` (no summary yet).
2. **On tool execution start (after arguments are parsed):** upgrade the row to `⟡ tool_name  action summary  running`.

In Stage 1 (line-oriented), phase 1 prints a line and phase 2 prints a second, updated line. In Stage 2+ (persistent screen), phase 2 overwrites phase 1 in place.

Completed events remain as single `done`, `failed`, or `cancelled` lines and do not collapse.

### Errors

- Render errors in red.
- Keep them concise: one-line summary.
- Full stack traces only when `--verbose` is set.

---

## Spinner Behavior

A spinner indicates work is happening before any content starts streaming.

Placement:
- Renders inline as the last transcript row.
- Label format: `Thinking…` while waiting for the first token from the provider.

Transitions:
- Spinner starts immediately after the user submits a prompt.
- Spinner is replaced by streamed assistant text as soon as the first text delta arrives.
- If the first delta is a tool call (no text), the spinner is replaced by the tool event row.

Library:
- Stage 1 only: use `ora` (already a dependency). `ora` writes directly to stdout and is acceptable in a line-oriented renderer.
- Stage 2+ must not use `ora`. It has the same stdout ownership problem as `@clack/prompts` — it conflicts with a managed screen model. Stage 2 must implement a custom spinner that renders through the layout manager.

---

## Approval and Diff Experience

Approval UX should remain inline and highly visible.

### File Changes

- Show a titled change section with the file path in cyan.
- Render a unified diff with colored lines (green additions, red removals, yellow hunk headers).
- Present approve/deny controls immediately after the diff.

### Shell Commands

- Show the exact command in a dedicated review block.
- Mark that the action is destructive or external.
- Present approve/deny controls immediately below the command.

### Approval State

While waiting for approval:
- the transcript shows a `waiting` state tool event row
- the footer status line indicates `⏳ Awaiting approval`

### Approval Library

Stage 1 may use `@clack/prompts` for simple confirm prompts — this is acceptable as a temporary measure.

Stage 2+ must replace `@clack/prompts` with a custom approval renderer. `@clack/prompts` takes over terminal output and will conflict with the persistent screen model. Plan for raw `readline` or a minimal custom prompt at that point.

---

## Cancellation (Ctrl+C)

SPEC.md requires mid-stream cancellation support.

### What cancellation means

Cancellation is scoped to what the UI and agent loop can actually control. The current provider interface (`LLMProvider.chat()`) and tool interface (`Tool.execute()`) have no cancellation channel — there is no `AbortSignal`, no `cancel()` method, and `run_command` has no subprocess kill path. This plumbing must be added before cancellation can propagate below the agent loop.

Until that plumbing exists, cancellation works as follows:

### Stage 1 (UI-only cancellation)

- First Ctrl+C during streaming: the UI stops consuming the provider's async iterator. The partial assistant response remains visible in the transcript. A muted `(cancelled)` marker is appended. The agent loop returns control to the REPL. The underlying provider stream may continue to completion in the background — this is acceptable for Stage 1.
- First Ctrl+C while a tool is executing: same behavior — the UI stops waiting for the tool result and returns to idle. The tool may still be running (especially `run_command`). The transcript shows the tool event row with `cancelled` state.
- First Ctrl+C while idle: exit Jarcode cleanly (close MCP connections, print exit message).
- Second rapid Ctrl+C: force exit immediately (`process.exit`).

### Future: full cancellation plumbing

For cancellation to propagate cleanly, the following changes are needed (outside this document's scope):
- `LLMProvider.chat()` must accept an `AbortSignal` and abort the HTTP request on signal.
- `Tool.execute()` must accept an `AbortSignal`.
- `run_command` must kill the child process on abort.
- The agent loop must wire the signal from the UI's Ctrl+C handler through to the active provider call or tool execution.

These changes require updating `providers/interface.ts` and `tools/interface.ts`, which requires explicit user approval per AGENTS.md.

### Visual

- The partial assistant response remains visible in the transcript.
- The footer status returns to idle.
- Any in-progress tool event shows `cancelled` state.

---

## One-Shot Mode

When Jarcode runs as a single command (`jarcode "find all TODOs"`), the rendering should be streamlined.

Differences from interactive mode:
- No header. The user already knows the context from their shell.
- No footer or status line. There is no ongoing session.
- No input prompt. The process exits after the response.
- Tool events still render inline (same format as interactive mode).
- Exit code 0 on success, 1 on error.

### Non-TTY and approval behavior

When stdout is not a TTY (e.g., `jarcode "..." | cat`, or CI pipelines), approval prompts cannot render interactively.

Rule: if stdout is not a TTY and `--yolo` is not set, auto-deny all destructive tool calls. The tool result should be `{ content: "Denied: non-interactive mode requires --yolo for destructive operations", isError: true }`. The agent sees the denial and can explain it to the user in its response. Exit code remains 0 unless the agent itself fails.

This avoids hanging on stdin reads that will never receive input, and avoids silently executing destructive actions in piped or scripted contexts.

Detection: `process.stdout.isTTY`.

### TTY one-shot with approval

When stdout is a TTY, one-shot mode renders approval prompts the same way interactive mode does. The user approves or denies, then the process continues and eventually exits.

---

## Color and Visual Language

Use a restrained terminal palette.

Roles:
- default text: normal terminal foreground
- assistant output: normal foreground
- user prompts: bold
- info/status: cyan
- tool events: green
- warnings: yellow
- errors: red
- file paths: cyan
- spinner: cyan
- approval prompt: yellow (draws attention)
- diffs:
  - additions: green
  - removals: red
  - hunk headers: yellow
  - file path headers: cyan

Avoid:
- excessive bright colors
- heavy box drawing around every element
- decorative banners
- background colors (they break on light/dark theme terminals)

---

## Input Behavior

The input area should support a familiar command workflow.

### TUI Scope

- plain single-line message entry
- slash commands (`/help`, `/clear`, `/model`, `/cost`)
- input history (up/down arrow) — available once `@clack/prompts` is replaced in Stage 2

### Out of TUI Scope

The following features affect CLI semantics and agent behavior, not just rendering. They are product features that belong in separate spec work, not in this TUI direction document:

- `@path` references (affects how prompts are built and sent to the agent)
- `!command` shortcut syntax (adds a new CLI input mode)
- multi-line input (affects prompt parsing)
- tab-completion for file paths (requires shell integration)

These may be implemented after the TUI stages are complete, guided by their own specifications.

---

## Terminal Size

Minimum supported terminal: 80 columns × 24 rows.

Behavior:
- Text wraps at terminal width. No horizontal scrolling.
- Tool event action summaries truncate with `…` if they exceed available space.
- Diffs render at full width.
- If the terminal is narrower than 80 columns, the UI still functions but may look cramped. No special narrow-mode layout.
- In Stage 2+, terminal resize events (`SIGWINCH`) should trigger a re-render of the header and footer.

---

## Interaction States

The UI should make these states visually distinct:

| State | Transcript Indicator | Footer Indicator |
|-------|---------------------|------------------|
| idle | — | model, turns, mode |
| thinking | spinner: `Thinking…` | `⟳ Thinking` |
| streaming | text appearing live | `⟳ Streaming` |
| tool executing | tool event row: `running` | `⟳ Tool: tool_name` |
| waiting for approval | tool event row: `waiting` | `⏳ Awaiting approval` |
| tool failed | tool event row: `failed` | returns to idle |
| turn complete | clean break | returns to idle |
| cancelled | `(cancelled)` marker | returns to idle |

---

## Implementation Direction

### Stage 1

Build a proper line-oriented renderer. Replace the temp scaffolding.

Deliverables:
- structured transcript rendering (user blocks, assistant blocks, tool event rows)
- tool event formatting with name, action summary, and state
- spinner before first token
- stronger approval blocks with clear file paths and colored diffs
- status line printed after each turn
- render hook factory extracted into `src/ui/transcript.ts` (currently duplicated across CLI files)
- syntax highlighting of completed code blocks via `shiki`

This stage stays line-oriented. No cursor manipulation, no alternate screen buffer.

### Stage 2

Introduce a persistent screen model.

Deliverables:
- layout state manager (header region, transcript region, footer region)
- transcript buffer that tracks all rendered content
- footer renders on a fixed bottom row, updated in place
- tool event lines update in place during execution
- input handler replaces `@clack/prompts` with `readline`-based input (enables history and custom prompts)
- terminal resize handling

### Stage 3

Move to a full terminal workspace.

Deliverables:
- fixed header (always visible, re-rendered on resize)
- fixed footer with live status updates
- scrollable transcript between header and footer
- inline approval and diff rendering within the scroll region
- input history (up/down arrow)

---

## Proposed UI Modules

| Module | Owns |
|--------|------|
| `src/ui/layout.ts` | screen region management (Stage 2+) |
| `src/ui/status-line.ts` | footer status formatting and rendering |
| `src/ui/transcript.ts` | transcript rendering, render hook factory, message formatting |
| `src/ui/input.ts` | input prompt, slash commands, future extensions |
| `src/ui/approval-view.ts` | approval prompts for file changes and shell commands |
| `src/ui/diff-view.ts` | unified diff generation and colorization |
| `src/ui/spinner.ts` | thinking spinner lifecycle |
| `src/ui/highlight.ts` | code block syntax highlighting via shiki |

`src/ui/index.ts` must remain re-export only (per AGENTS.md).

---

## Non-Goals

For the first TUI implementation:

- no mouse-driven UI
- no multi-pane IDE clone
- no excessive animations
- no hidden approval flows
- no dependency on a GUI environment
- no alternate screen buffer in Stage 1
- no custom key bindings beyond standard readline

---

## Acceptance Criteria

The TUI implementation is on track when:

- the interface feels like a stable terminal workspace, not a raw `console.log` dump
- users can always tell what the agent is doing (thinking, streaming, executing, waiting)
- approvals are impossible to miss and easy to review
- tool activity is visible without overwhelming the transcript
- the layout remains readable at 80×24
- cancellation works cleanly and leaves the terminal in a good state
- one-shot mode produces clean output suitable for piping
