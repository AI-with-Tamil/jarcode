# Jarcode — Tasks

## Status Legend
- [ ] not started
- [~] in progress
- [x] done

---

## Phase 1 — Foundation
- [x] Scaffold project (package.json, tsconfig, folder structure, bun setup)
- [x] All `types.ts` and `interface.ts` files (contracts only, no implementation)
- [x] Config module (`src/config/`)
- [x] Anthropic provider (`src/providers/anthropic.ts`)

## Phase 2 — Agent Loop
- [x] Basic REPL (`src/cli/`)
- [x] Agent loop (`src/agent/`)
- [x] `run_command` tool
- [x] `read_file` / `write_file` / `edit_file` tools
- [x] End-to-end working: type a message → agent edits a file

## Phase 3 — Full Providers
- [x] OpenAI provider
- [x] Gemini provider
- [x] `/model` switch mid-session

## Phase 4 — Tools Completion
- [x] `list_dir`
- [x] `search_code`
- [x] `web_fetch`
- [x] Approval prompts + diff view

## Phase 5 — MCP
- [x] MCP client (`src/mcp/`)
- [x] stdio transport
- [x] SSE transport
- [x] Tool registry merge

## Phase 6 — Context Management
- [ ] Token counting
- [ ] Sliding window
- [ ] Summarization

## Phase 7 — Polish & Ship
- [ ] `/cost` command
- [ ] `--verbose` flag
- [ ] `jarcode init` wizard
- [ ] `bun build` binary
- [ ] npm publish
