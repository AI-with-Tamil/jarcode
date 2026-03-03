import type { McpServerConfig, ProjectConfig, UserConfig } from "./types";

type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function validateApiKeys(value: unknown): ValidationResult<UserConfig["apiKeys"]> {
  if (!isRecord(value)) {
    return { ok: false, error: "apiKeys must be an object" };
  }

  const { anthropic, openai, gemini } = value;

  if (anthropic !== undefined && !isString(anthropic)) {
    return { ok: false, error: "apiKeys.anthropic must be a string" };
  }

  if (openai !== undefined && !isString(openai)) {
    return { ok: false, error: "apiKeys.openai must be a string" };
  }

  if (gemini !== undefined && !isString(gemini)) {
    return { ok: false, error: "apiKeys.gemini must be a string" };
  }

  return {
    ok: true,
    value: {
      anthropic,
      openai,
      gemini,
    },
  };
}

function validateStringRecord(
  value: unknown,
  fieldName: string,
): ValidationResult<Record<string, string>> {
  if (!isRecord(value)) {
    return { ok: false, error: `${fieldName} must be an object` };
  }

  for (const [key, entry] of Object.entries(value)) {
    if (!isString(entry)) {
      return { ok: false, error: `${fieldName}.${key} must be a string` };
    }
  }

  return {
    ok: true,
    value: Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, entry as string]),
    ),
  };
}

function validateMcpServerConfig(
  value: unknown,
  serverName: string,
): ValidationResult<McpServerConfig> {
  if (!isRecord(value)) {
    return { ok: false, error: `mcpServers.${serverName} must be an object` };
  }

  const { command, args, env, transport, url } = value;

  if (
    transport !== undefined &&
    transport !== "stdio" &&
    transport !== "https" &&
    transport !== "sse"
  ) {
    return {
      ok: false,
      error: `mcpServers.${serverName}.transport must be "stdio", "https", or "sse"`,
    };
  }

  if (url !== undefined && !isString(url)) {
    return { ok: false, error: `mcpServers.${serverName}.url must be a string` };
  }

  const resolvedTransport = transport ?? "stdio";
  const validatedCommand = isString(command) ? command : undefined;
  const validatedArgs = isStringArray(args) ? args : undefined;
  const validatedUrl = isString(url) ? url : undefined;

  if (resolvedTransport === "stdio") {
    if (!validatedCommand) {
      return {
        ok: false,
        error: `mcpServers.${serverName}.command must be a string`,
      };
    }

    if (!validatedArgs) {
      return {
        ok: false,
        error: `mcpServers.${serverName}.args must be a string[]`,
      };
    }
  }

  if (
    (resolvedTransport === "https" || resolvedTransport === "sse") &&
    !validatedUrl
  ) {
    return {
      ok: false,
      error: `mcpServers.${serverName}.url must be a string when transport is "${resolvedTransport}"`,
    };
  }

  if (env !== undefined) {
    const envResult = validateStringRecord(env, `mcpServers.${serverName}.env`);
    if (!envResult.ok) {
      return envResult;
    }

    return {
      ok: true,
      value: {
        command: validatedCommand,
        args: validatedArgs,
        env: envResult.value,
        transport,
        url: validatedUrl,
      },
    };
  }

  return {
    ok: true,
    value: {
      command: validatedCommand,
      args: validatedArgs,
      transport,
      url: validatedUrl,
    },
  };
}

function validateMcpServers(
  value: unknown,
): ValidationResult<Record<string, McpServerConfig>> {
  if (!isRecord(value)) {
    return { ok: false, error: "mcpServers must be an object" };
  }

  const entries: Array<[string, McpServerConfig]> = [];

  for (const [serverName, serverConfig] of Object.entries(value)) {
    const serverResult = validateMcpServerConfig(serverConfig, serverName);
    if (!serverResult.ok) {
      return serverResult;
    }

    entries.push([serverName, serverResult.value]);
  }

  return { ok: true, value: Object.fromEntries(entries) };
}

/** Validates and narrows a user config object. */
export function validateUserConfig(value: unknown): ValidationResult<UserConfig> {
  if (!isRecord(value)) {
    return { ok: false, error: "User config must be an object" };
  }

  const { provider, model, apiKeys, maxTurns } = value;

  if (!isString(provider)) {
    return { ok: false, error: "provider must be a string" };
  }

  if (!isString(model)) {
    return { ok: false, error: "model must be a string" };
  }

  if (typeof maxTurns !== "number" || !Number.isInteger(maxTurns) || maxTurns < 1) {
    return { ok: false, error: "maxTurns must be a positive integer" };
  }

  const apiKeysResult = validateApiKeys(apiKeys);
  if (!apiKeysResult.ok) {
    return apiKeysResult;
  }

  return {
    ok: true,
    value: {
      provider,
      model,
      apiKeys: apiKeysResult.value,
      maxTurns,
    },
  };
}

/** Validates and narrows a project config object. */
export function validateProjectConfig(value: unknown): ValidationResult<ProjectConfig> {
  if (!isRecord(value)) {
    return { ok: false, error: "Project config must be an object" };
  }

  const { ignore, systemPrompt, mcpServers } = value;

  if (!isStringArray(ignore)) {
    return { ok: false, error: "ignore must be a string[]" };
  }

  if (systemPrompt !== undefined && !isString(systemPrompt)) {
    return { ok: false, error: "systemPrompt must be a string" };
  }

  const mcpServersResult = validateMcpServers(mcpServers);
  if (!mcpServersResult.ok) {
    return mcpServersResult;
  }

  return {
    ok: true,
    value: {
      ignore,
      systemPrompt,
      mcpServers: mcpServersResult.value,
    },
  };
}
