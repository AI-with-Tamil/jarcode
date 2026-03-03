import type { Tool } from "./interface";
import { createErrorResult, createSuccessResult } from "./result";
import type { ToolRuntimeOptions } from "./runtime";

type WebFetchInput = {
  url: string;
};

/** Creates the built-in web_fetch tool. */
export function createWebFetchTool(options: ToolRuntimeOptions): Tool {
  return {
    definition: {
      name: "web_fetch",
      description: "Fetch a URL and return simplified text content.",
      inputSchema: {
        properties: {
          url: { type: "string" },
        },
        required: ["url"],
      },
    },
    execute: async (input: unknown) => executeWebFetch(options, input),
  };
}

async function executeWebFetch(options: ToolRuntimeOptions, input: unknown) {
  const parsed = parseWebFetchInput(input);
  if (!parsed.ok) {
    return createErrorResult(parsed.error);
  }

  try {
    const body = await options.fetchUrl(parsed.value.url);
    return createSuccessResult(extractText(body));
  } catch (error: unknown) {
    return createErrorResult(
      `Failed to fetch ${parsed.value.url}: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
}

function extractText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseWebFetchInput(input: unknown):
  | { ok: true; value: WebFetchInput }
  | { ok: false; error: string } {
  if (!isRecord(input) || typeof input.url !== "string") {
    return { ok: false, error: "web_fetch requires a string url" };
  }

  return {
    ok: true,
    value: {
      url: input.url,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
