/** Returns the Phase 2 REPL help text. */
export function getHelpText(): string {
  return [
    "Available commands:",
    "/help  Show available session commands",
    "/clear Clear conversation history",
    "/model <id> Switch the active model for this session",
  ].join("\n");
}
