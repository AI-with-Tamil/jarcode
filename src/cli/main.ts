import { Command } from "commander";

import { resolveConfig } from "../config";
import { initializeMcpManager, type McpManager } from "../mcp";
import { createProvider } from "../providers/registry";
import { getBuiltInTools, mergeTools } from "../tools/registry";
import { startRepl } from "./repl";
import { createApprovalHandlers, createCliSession } from "./session";

type CliOptions = {
  demo: boolean;
  mcp?: boolean;
  maxTurns?: number;
  model?: string;
  provider?: string;
  verbose: boolean;
  yolo: boolean;
};

type CliDependencies = {
  createBuiltInTools?: typeof getBuiltInTools;
  createCliSession?: typeof createCliSession;
  createMcpManager?: typeof initializeMcpManager;
  createProvider?: typeof createProvider;
  resolveConfig?: typeof resolveConfig;
  startRepl?: typeof startRepl;
  stdinIsTTY?: boolean;
  stdoutIsTTY?: boolean;
};

/** Runs the Jarcode CLI and returns a process exit code. */
export async function runCli(
  argv: string[] = process.argv,
  dependencies: CliDependencies = {},
): Promise<number> {
  const program = new Command();

  program
    .name("jarcode")
    .argument("[prompt]")
    .option("--provider <provider>")
    .option("--model <model>")
    .option("--demo")
    .option("--yolo")
    .option("--max-turns <maxTurns>", "Max tool calls per turn", parseIntegerOption)
    .option("--verbose")
    .option("--no-mcp");

  program.parse(argv);

  const prompt = program.args[0];
  const options = program.opts<CliOptions>();
  const resolveConfigFn = dependencies.resolveConfig ?? resolveConfig;
  const createProviderFn = dependencies.createProvider ?? createProvider;
  const createBuiltInToolsFn =
    dependencies.createBuiltInTools ?? getBuiltInTools;
  const createCliSessionFn =
    dependencies.createCliSession ?? createCliSession;
  const startReplFn = dependencies.startRepl ?? startRepl;

  const resolved = await resolveConfigFn({
    overrides: {
      provider: options.provider,
      model: options.model,
      maxTurns: options.maxTurns,
    },
  });

  if (!resolved.ok) {
    process.stderr.write(`${resolved.error}\n`);
    return 1;
  }

  let mcpManager: McpManager | undefined;
  let cliSession: ReturnType<typeof createCliSession> | undefined;

  try {
    const provider = createProviderFn(resolved.value, { demo: options.demo });
    const interactive = Boolean(dependencies.stdinIsTTY ?? process.stdin.isTTY)
      && Boolean(dependencies.stdoutIsTTY ?? process.stdout.isTTY);

    if (options.mcp !== false) {
      mcpManager = await (
        dependencies.createMcpManager ?? initializeMcpManager
      )({
        cwd: process.cwd(),
        env: process.env,
        serverConfigs: resolved.value.mcpServers,
      });
    }

    cliSession = createCliSessionFn({
      approvalMode: options.yolo ? "YOLO" : "SAFE",
      cwd: process.cwd(),
      maxTurns: resolved.value.maxTurns,
      mcpCount: mcpManager?.connections.length ?? 0,
      mcpSummary: buildMcpSummary(mcpManager),
      model: provider.model.id,
      oneShot: typeof prompt === "string" && prompt.trim().length > 0,
      provider: provider.model.provider,
      stdinIsTTY: dependencies.stdinIsTTY,
      stdoutIsTTY: dependencies.stdoutIsTTY,
    });
    await cliSession.ui.start();

    for (const warning of mcpManager?.warnings ?? []) {
      cliSession.ui.appendInfo(`MCP warning (${warning.serverName}): ${warning.message}`);
    }

    const approvals = createApprovalHandlers(cliSession.ui, {
      interactive,
      yolo: options.yolo,
    });
    const builtInTools = createBuiltInToolsFn({
      approveCommand: approvals.approveCommand,
      approveDiff: approvals.approveDiff,
      cwd: process.cwd(),
      yolo: options.yolo,
      verbose: options.verbose,
    });
    const tools = mergeTools(builtInTools, mcpManager?.tools ?? []);

    if (typeof prompt === "string" && prompt.trim().length > 0) {
      cliSession.ui.appendUserMessage(prompt);
      await cliSession.runPromptTurn({
        maxToolCalls: resolved.value.maxTurns,
        messages: [{ role: "user", content: prompt }],
        provider,
        tools,
      });
      return 0;
    }

    cliSession.ui.appendInfo(
      options.demo ? "Starting Jarcode REPL in demo mode." : "Starting Jarcode REPL.",
    );
    await startReplFn({
      config: resolved.value,
      maxToolCalls: resolved.value.maxTurns,
      provider,
      tools,
      approvalMode: options.yolo ? "YOLO" : "SAFE",
      ui: cliSession.ui,
    });
    return 0;
  } catch (error: unknown) {
    process.stderr.write(
      `${error instanceof Error ? error.message : "Jarcode failed"}\n`,
    );
    return 1;
  } finally {
    if (cliSession) {
      await cliSession.ui.stop();
    }
    if (mcpManager) {
      await mcpManager.close();
    }
  }
}

function parseIntegerOption(value: string, _previous?: number): number {
  const parsed = Number.parseInt(value, 10);

  if (Number.isNaN(parsed) || parsed < 1) {
    throw new Error("max-turns must be a positive integer");
  }

  return parsed;
}

function buildMcpSummary(manager: McpManager | undefined): string | undefined {
  if (!manager || manager.connections.length === 0) {
    return undefined;
  }

  return `MCP: ${manager.connections.length} connected`;
}
