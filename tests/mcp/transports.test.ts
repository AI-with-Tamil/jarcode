import { describe, expect, test } from "bun:test";

import { createMcpTransport } from "../../src/mcp";

describe("createMcpTransport", () => {
  test("creates a stdio transport", () => {
    const handle = createMcpTransport(
      "local",
      {
        command: "node",
        args: ["server.js"],
      },
      { cwd: process.cwd(), env: {} },
    );

    expect(handle.kind).toBe("stdio");
    expect(handle.transport.constructor.name).toBe("StdioClientTransport");
  });

  test("creates a streamable HTTP transport", () => {
    const handle = createMcpTransport(
      "docs",
      {
        transport: "https",
        url: "https://example.com/mcp",
      },
      { cwd: process.cwd(), env: {} },
    );

    expect(handle.kind).toBe("https");
    expect(handle.transport.constructor.name).toBe(
      "StreamableHTTPClientTransport",
    );
  });

  test("creates a legacy SSE transport", () => {
    const handle = createMcpTransport(
      "legacy",
      {
        transport: "sse",
        url: "http://localhost:3000/sse",
      },
      { cwd: process.cwd(), env: {} },
    );

    expect(handle.kind).toBe("sse");
    expect(handle.transport.constructor.name).toBe("SSEClientTransport");
  });

  test("expands stdio environment placeholders", () => {
    const handle = createMcpTransport(
      "local",
      {
        command: "node",
        args: ["server.js"],
        env: {
          TOKEN: "${DEMO_TOKEN}",
        },
      },
      {
        cwd: process.cwd(),
        env: {
          DEMO_TOKEN: "secret",
        },
      },
    );
    const serverParams = (
      handle.transport as unknown as {
        _serverParams: { env?: Record<string, string> };
      }
    )._serverParams;

    expect(serverParams.env?.TOKEN).toBe("secret");
  });

  test("errors when an env placeholder is unresolved", () => {
    expect(() =>
      createMcpTransport(
        "local",
        {
          command: "node",
          args: ["server.js"],
          env: {
            TOKEN: "${DEMO_TOKEN}",
          },
        },
        { cwd: process.cwd(), env: {} },
      ),
    ).toThrow("references missing environment variable DEMO_TOKEN");
  });
});
