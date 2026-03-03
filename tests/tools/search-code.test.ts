import { afterEach, describe, expect, test } from "bun:test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createSearchCodeTool } from "../../src/tools/search-code";
import { createTempDir, createToolRuntimeOptions, removeTempDir } from "./helpers";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((path) => removeTempDir(path)));
});

describe("search_code", () => {
  test("finds matches with ripgrep", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    await writeFile(join(tempDir, "demo.ts"), "const value = 42;\n", "utf8");
    const tool = createSearchCodeTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({ pattern: "value" });

    expect(result.isError).toBe(false);
    expect(result.content).toContain("demo.ts:1:const value = 42;");
  });

  test("returns a no-match success result", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    await writeFile(join(tempDir, "demo.ts"), "const value = 42;\n", "utf8");
    const tool = createSearchCodeTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({ pattern: "missing" });

    expect(result.isError).toBe(false);
    expect(result.content).toContain("No matches found");
  });
});
