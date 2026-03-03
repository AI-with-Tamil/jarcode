import { afterEach, describe, expect, test } from "bun:test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createReadFileTool } from "../../src/tools/read-file";
import { createTempDir, createToolRuntimeOptions, removeTempDir } from "./helpers";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((path) => removeTempDir(path)));
});

describe("read_file", () => {
  test("reads the full contents of a file", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    await writeFile(join(tempDir, "demo.txt"), "alpha\nbeta\n", "utf8");
    const tool = createReadFileTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({ path: "demo.txt" });

    expect(result.isError).toBe(false);
    expect(result.content).toContain("alpha");
    expect(result.content).toContain("beta");
  });

  test("reads a selected line range", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    await writeFile(join(tempDir, "demo.txt"), "one\ntwo\nthree\n", "utf8");
    const tool = createReadFileTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({
      path: "demo.txt",
      startLine: 2,
      endLine: 3,
    });

    expect(result.isError).toBe(false);
    expect(result.content).toContain("two\nthree");
    expect(result.content).not.toContain("one");
  });
});
