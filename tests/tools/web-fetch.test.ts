import { describe, expect, test } from "bun:test";

import { createWebFetchTool } from "../../src/tools/web-fetch";
import { createToolRuntimeOptions } from "./helpers";

describe("web_fetch", () => {
  test("strips basic html to text", async () => {
    const tool = createWebFetchTool(
      createToolRuntimeOptions(process.cwd(), {
        fetchUrl: async () =>
          "<html><body><h1>Hello</h1><p>World</p><script>ignored()</script></body></html>",
      }),
    );

    const result = await tool.execute({ url: "https://example.com" });

    expect(result.isError).toBe(false);
    expect(result.content).toContain("Hello World");
    expect(result.content).not.toContain("ignored()");
  });

  test("returns an error when fetch fails", async () => {
    const tool = createWebFetchTool(
      createToolRuntimeOptions(process.cwd(), {
        fetchUrl: async () => {
          throw new Error("network failure");
        },
      }),
    );

    const result = await tool.execute({ url: "https://example.com" });

    expect(result.isError).toBe(true);
    expect(result.content).toContain("network failure");
  });
});
