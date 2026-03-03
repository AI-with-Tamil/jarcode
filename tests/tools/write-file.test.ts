import { afterEach, describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { createWriteFileTool } from "../../src/tools/write-file";
import { createTempDir, createToolRuntimeOptions, removeTempDir } from "./helpers";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((path) => removeTempDir(path)));
});

describe("write_file", () => {
  test("creates a new file after approval", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    const tool = createWriteFileTool(createToolRuntimeOptions(tempDir));

    const result = await tool.execute({ path: "new.txt", content: "hello" });

    expect(result.isError).toBe(false);
    expect(await readFile(join(tempDir, "new.txt"), "utf8")).toBe("hello");
  });

  test("returns an error when approval is denied", async () => {
    const tempDir = await createTempDir();
    tempDirs.push(tempDir);
    const tool = createWriteFileTool(
      createToolRuntimeOptions(tempDir, {
        yolo: false,
        approveDiff: async () => false,
      }),
    );

    const result = await tool.execute({ path: "blocked.txt", content: "hello" });

    expect(result.isError).toBe(true);
    expect(result.content).toContain("User denied");
  });
});
