import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { loadProjectConfig, resolveConfig, validateProjectConfig } from "../../src/config";
import { createTempDir, removeTempDir } from "../tools/helpers";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const path = tempDirs.pop();
    if (path) {
      await removeTempDir(path);
    }
  }
});

describe("MCP config validation", () => {
  test("accepts https MCP servers with a url", () => {
    const result = validateProjectConfig({
      ignore: [],
      mcpServers: {
        docs: {
          transport: "https",
          url: "https://example.com/mcp",
        },
      },
    });

    expect(result.ok).toBe(true);
  });

  test("accepts sse MCP servers with a url", () => {
    const result = validateProjectConfig({
      ignore: [],
      mcpServers: {
        legacy: {
          transport: "sse",
          url: "http://localhost:3001/sse",
        },
      },
    });

    expect(result.ok).toBe(true);
  });

  test("rejects https MCP servers without a url", () => {
    const result = validateProjectConfig({
      ignore: [],
      mcpServers: {
        docs: {
          transport: "https",
        },
      },
    });

    expect(result).toEqual({
      ok: false,
      error: 'mcpServers.docs.url must be a string when transport is "https"',
    });
  });

  test("rejects stdio MCP servers without command and args", () => {
    const result = validateProjectConfig({
      ignore: [],
      mcpServers: {
        local: {
          transport: "stdio",
        },
      },
    });

    expect(result).toEqual({
      ok: false,
      error: "mcpServers.local.command must be a string",
    });
  });

  test("loads project config with MCP urls preserved", async () => {
    const cwd = await createProjectWithConfig({
      ignore: [],
      mcpServers: {
        docs: {
          transport: "https",
          url: "https://example.com/mcp",
        },
      },
    });

    const result = await loadProjectConfig(cwd);

    expect(result.ok).toBe(true);
    expect(result.ok && result.value?.mcpServers.docs.url).toBe(
      "https://example.com/mcp",
    );
  });

  test("resolves local .jarcode/config.json as a repo-local user config", async () => {
    const cwd = await createProjectWithConfig({
      ignore: [],
      mcpServers: {},
    });

    await mkdir(join(cwd, ".jarcode"), { recursive: true });
    await writeFile(join(cwd, ".jarcode", "config.json"), JSON.stringify({
      apiKeys: {
        gemini: "local-key",
      },
      maxTurns: 25,
      model: "gemini-2.5-flash",
      provider: "gemini",
    }), "utf8");

    const result = await resolveConfig({ cwd });

    expect(result.ok).toBe(true);
    expect(result.ok && result.value.provider).toBe("gemini");
    expect(result.ok && result.value.model).toBe("gemini-2.5-flash");
    expect(result.ok && result.value.apiKeys.gemini).toBe("local-key");
  });
});

async function createProjectWithConfig(config: unknown): Promise<string> {
  const cwd = await createTempDir();
  tempDirs.push(cwd);

  await mkdir(cwd, { recursive: true });
  await writeFile(join(cwd, ".jarcode.json"), JSON.stringify(config), "utf8");
  return cwd;
}
