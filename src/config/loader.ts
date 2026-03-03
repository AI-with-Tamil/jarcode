import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { cosmiconfig } from "cosmiconfig";

import { getDefaultConfig } from "./defaults";
import { validateProjectConfig, validateUserConfig } from "./schema";
import type { McpServerConfig, ProjectConfig, ResolvedConfig, UserConfig } from "./types";

type ConfigResult<T> = { ok: true; value: T } | { ok: false; error: string };

type ConfigOverrides = Partial<ResolvedConfig>;

export type LoadConfigOptions = {
  cwd?: string;
  overrides?: ConfigOverrides;
};

const LOCAL_CONFIG_PATH = [".jarcode", "config.json"] as const;

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function cloneApiKeys(source: ResolvedConfig["apiKeys"]): ResolvedConfig["apiKeys"] {
  return {
    anthropic: source.anthropic,
    openai: source.openai,
    gemini: source.gemini,
  };
}

function cloneMcpServers(
  source: Record<string, McpServerConfig>,
): Record<string, McpServerConfig> {
  return Object.fromEntries(
    Object.entries(source).map(([name, serverConfig]) => [
      name,
      {
        command: serverConfig.command,
        args: serverConfig.args ? [...serverConfig.args] : undefined,
        env: serverConfig.env ? { ...serverConfig.env } : undefined,
        transport: serverConfig.transport,
        url: serverConfig.url,
      },
    ]),
  );
}

function mergeResolvedConfig(
  base: ResolvedConfig,
  override: ConfigOverrides,
): ResolvedConfig {
  return {
    provider: override.provider ?? base.provider,
    model: override.model ?? base.model,
    apiKeys: mergeApiKeys(base.apiKeys, override.apiKeys),
    maxTurns: override.maxTurns ?? base.maxTurns,
    ignore: override.ignore ? [...override.ignore] : [...base.ignore],
    systemPrompt: override.systemPrompt ?? base.systemPrompt,
    mcpServers: {
      ...cloneMcpServers(base.mcpServers),
      ...cloneMcpServers(override.mcpServers ?? {}),
    },
  };
}

function mergeApiKeys(
  base: ResolvedConfig["apiKeys"],
  override: ResolvedConfig["apiKeys"] | undefined,
): ResolvedConfig["apiKeys"] {
  const merged = cloneApiKeys(base);

  if (!override) {
    return merged;
  }

  if (override.anthropic !== undefined) {
    merged.anthropic = override.anthropic;
  }

  if (override.openai !== undefined) {
    merged.openai = override.openai;
  }

  if (override.gemini !== undefined) {
    merged.gemini = override.gemini;
  }

  return merged;
}

function toResolvedConfig(source: UserConfig | ProjectConfig): ConfigOverrides {
  if ("provider" in source) {
    return {
      provider: source.provider,
      model: source.model,
      apiKeys: source.apiKeys,
      maxTurns: source.maxTurns,
    };
  }

  return {
    ignore: source.ignore,
    systemPrompt: source.systemPrompt,
    mcpServers: source.mcpServers,
  };
}

function readEnvironmentConfig(
  env: NodeJS.ProcessEnv = process.env,
): ConfigOverrides {
  return {
    apiKeys: {
      anthropic: env.ANTHROPIC_API_KEY,
      openai: env.OPENAI_API_KEY,
      gemini: env.GEMINI_API_KEY,
    },
  };
}

/** Returns the absolute path to the user config file. */
export function getUserConfigPath(homeDirectory: string = homedir()): string {
  return join(homeDirectory, ".jarcode", "config.json");
}

/** Loads and validates the user config file if it exists. */
export async function loadUserConfig(
  filePath: string = getUserConfigPath(),
): Promise<ConfigResult<UserConfig | null>> {
  try {
    const fileContents = await readFile(filePath, "utf8");
    const parsed: unknown = JSON.parse(fileContents);
    const validationResult = validateUserConfig(parsed);

    if (!validationResult.ok) {
      return {
        ok: false,
        error: `Invalid user config at ${filePath}: ${validationResult.error}`,
      };
    }

    return { ok: true, value: validationResult.value };
  } catch (error: unknown) {
    if (isMissingFileError(error)) {
      return { ok: true, value: null };
    }

    if (error instanceof SyntaxError) {
      return { ok: false, error: `Invalid JSON in user config at ${filePath}` };
    }

    return {
      ok: false,
      error: `Failed to read user config at ${filePath}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    };
  }
}

/** Loads and validates the nearest project config file for a working directory. */
export async function loadProjectConfig(
  cwd: string = process.cwd(),
): Promise<ConfigResult<ProjectConfig | null>> {
  try {
    const explorer = cosmiconfig("jarcode", {
      searchPlaces: [
        ".jarcode.json",
        ".jarcoderc",
        ".jarcoderc.json",
        "package.json",
      ],
    });
    const searchResult = await explorer.search(resolve(cwd));

    if (searchResult === null) {
      return { ok: true, value: null };
    }

    const validationResult = validateProjectConfig(searchResult.config);
    if (!validationResult.ok) {
      return {
        ok: false,
        error: `Invalid project config at ${searchResult.filepath}: ${validationResult.error}`,
      };
    }

    return { ok: true, value: validationResult.value };
  } catch (error: unknown) {
    return {
      ok: false,
      error: `Failed to load project config: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    };
  }
}

/** Loads and validates a repo-local user config file if it exists. */
export async function loadLocalConfig(
  cwd: string = process.cwd(),
): Promise<ConfigResult<UserConfig | null>> {
  const filePath = join(resolve(cwd), ...LOCAL_CONFIG_PATH);
  return loadUserConfig(filePath);
}

/** Resolves the final config from defaults, files, environment variables, and overrides. */
export async function resolveConfig(
  options: LoadConfigOptions = {},
): Promise<ConfigResult<ResolvedConfig>> {
  const defaults = getDefaultConfig();
  const userConfigResult = await loadUserConfig();

  if (!userConfigResult.ok) {
    return userConfigResult;
  }

  const projectConfigResult = await loadProjectConfig(options.cwd);
  if (!projectConfigResult.ok) {
    return projectConfigResult;
  }
  const localConfigResult = await loadLocalConfig(options.cwd);
  if (!localConfigResult.ok) {
    return localConfigResult;
  }

  const mergedUserConfig = userConfigResult.value
    ? mergeResolvedConfig(defaults, toResolvedConfig(userConfigResult.value))
    : defaults;
  const mergedProjectConfig = projectConfigResult.value
    ? mergeResolvedConfig(
        mergedUserConfig,
        toResolvedConfig(projectConfigResult.value),
      )
    : mergedUserConfig;
  const mergedLocalConfig = localConfigResult.value
    ? mergeResolvedConfig(mergedProjectConfig, toResolvedConfig(localConfigResult.value))
    : mergedProjectConfig;
  const mergedEnvironmentConfig = mergeResolvedConfig(
    mergedLocalConfig,
    readEnvironmentConfig(),
  );

  return {
    ok: true,
    value: mergeResolvedConfig(
      mergedEnvironmentConfig,
      options.overrides ?? {},
    ),
  };
}
