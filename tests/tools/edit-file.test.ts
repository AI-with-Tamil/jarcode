import { afterEach, describe, expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createEditFileTool } from "../../src/tools/edit-file";
import { createTempDir, createToolRuntimeOptions, removeTempDir } from "./helpers";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((path) => removeTempDir(path)));
});

describe("edit_file", () => {
  test("replaces the first matching string", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    await writeFile(join(tempDir, "demo.txt"), "alpha beta alpha", "utf8");
    const tool = createEditFileTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({
      path: "demo.txt",
      search: "alpha",
      replace: "gamma",
    });

    expect(result.isError).toBe(false);
    expect(await readFile(join(tempDir, "demo.txt"), "utf8")).toBe("gamma beta alpha");
  });

  test("returns an error when the search string is missing", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    await writeFile(join(tempDir, "demo.txt"), "alpha beta", "utf8");
    const tool = createEditFileTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({
      path: "demo.txt",
      search: "missing",
      replace: "gamma",
    });

    expect(result.isError).toBe(true);
    expect(result.content).toContain("Search string not found");
  });
});
