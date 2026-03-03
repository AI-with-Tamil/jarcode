import type { ResolvedConfig } from "../config/types";
import type { LLMProvider } from "../providers/interface";
import type { Tool } from "../tools/interface";
import type { UiSession } from "../ui";
import { createCliSession } from "./session";

export type ReplOptions = {
  approvalMode?: "SAFE" | "YOLO";
  config: ResolvedConfig;
  maxToolCalls: number;
  provider: LLMProvider;
  tools: Tool[];
  ui?: UiSession;
};

/** Starts the interactive Jarcode REPL. */
export async function startRepl(options: ReplOptions): Promise<void> {
  const session = createCliSession({
    approvalMode: options.approvalMode ?? "SAFE",
    cwd: process.cwd(),
    maxTurns: options.maxToolCalls,
    mcpCount: 0,
    model: options.provider.model.id,
    oneShot: false,
    provider: options.provider.model.provider,
    ui: options.ui,
  });
  if (!options.ui) {
    await session.ui.start();
  }
  await session.runInteractiveLoop(options);
  if (!options.ui) {
    await session.ui.stop();
  }
}
