import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createListDirTool } from "../../src/tools/list-dir";
import { createTempDir, createToolRuntimeOptions, removeTempDir } from "./helpers";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((path) => removeTempDir(path)));
});

describe("list_dir", () => {
  test("lists top-level directory entries", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    await mkdir(join(tempDir, "nested"));
    await writeFile(join(tempDir, "file.txt"), "hello", "utf8");
    const tool = createListDirTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({});

    expect(result.isError).toBe(false);
    expect(result.content).toContain("[dir] nested");
    expect(result.content).toContain("[file] file.txt");
  });

  test("supports recursive listing with depth", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    await mkdir(join(tempDir, "nested", "deep"), { recursive: true });
    await writeFile(join(tempDir, "nested", "deep", "file.txt"), "hello", "utf8");
    const tool = createListDirTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({ recursive: true, depth: 2 });

    expect(result.isError).toBe(false);
    expect(result.content).toContain("nested/deep/file.txt");
  });
});
