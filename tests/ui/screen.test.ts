import { describe, expect, test } from "bun:test";

import { buildScreenFrame } from "../../src/ui/screen";

describe("buildScreenFrame", () => {
  test("pins the input box and status row to the bottom of the frame", () => {
    const frame = buildScreenFrame({
      bodyLines: ["line 1", "line 2"],
      bodyOffset: 0,
      infoText: "Jarcode info",
      inputText: "jarcode> prompt",
      statusLines: ["(cli) [SAFE] [0/25]"],
      titleLines: ["Cli: jarcode", ""],
    }, {
      columns: 20,
      rows: 10,
    });

    const lines = stripAnsi(frame).split("\n");

    expect(lines.at(0)).toBe("Cli: jarcode");
    expect(lines.at(6)).toBe("┌──────────────────┐");
    expect(lines.at(7)).toBe("│jarcode> prompt   │");
    expect(lines.at(8)).toBe("└──────────────────┘");
    expect(lines.at(9)).toBe("(cli) [SAFE] [0/25]");
  });

  test("keeps the status row after the input box when there is enough space", () => {
    const frame = buildScreenFrame({
      bodyLines: ["line 1"],
      bodyOffset: 0,
      infoText: "Jarcode info",
      inputText: "jarcode> prompt",
      statusLines: ["(cli) [SAFE] [0/25]"],
      titleLines: ["Cli: jarcode", ""],
    }, {
      columns: 20,
      rows: 11,
    });

    const lines = stripAnsi(frame).split("\n");

    expect(lines.at(9)).toBe("└──────────────────┘");
    expect(lines.at(10)).toBe("(cli) [SAFE] [0/25]");
  });

  test("keeps the newest body lines when space is limited", () => {
    const frame = buildScreenFrame({
      bodyLines: ["line 1", "line 2", "line 3", "line 4"],
      bodyOffset: 0,
      infoText: "Jarcode info",
      inputText: "jarcode> prompt",
      statusLines: ["(cli) [SAFE] [0/25]"],
      titleLines: ["Cli: jarcode", ""],
    }, {
      columns: 20,
      rows: 12,
    });

    const lines = stripAnsi(frame).split("\n");

    expect(lines).toContain("line 4");
    expect(lines).not.toContain("line 1");
  });

  test("keeps startup body content above the fixed input box", () => {
    const frame = buildScreenFrame({
      bodyLines: ["Jarcode", "provider/model"],
      bodyOffset: 0,
      infoText: "Jarcode info",
      inputText: "jarcode> prompt",
      statusLines: ["(cli) [SAFE] [0/25]"],
      titleLines: ["Cli: jarcode", ""],
    }, {
      columns: 30,
      rows: 12,
    });

    const lines = stripAnsi(frame).split("\n");
    const jarcodeIndex = lines.findIndex((line) => line === "Jarcode");
    const promptIndex = lines.findIndex((line) => line.includes("jarcode> prompt"));

    expect(jarcodeIndex).toBeGreaterThanOrEqual(4);
    expect(promptIndex).toBe(9);
  });

  test("shows older body lines when scrolled up", () => {
    const frame = buildScreenFrame({
      bodyLines: ["line 1", "line 2", "line 3", "line 4"],
      bodyOffset: 2,
      infoText: "Jarcode info",
      inputText: "jarcode> prompt",
      statusLines: ["(cli) [SAFE] [0/25]"],
      titleLines: ["Cli: jarcode", ""],
    }, {
      columns: 20,
      rows: 12,
    });

    const lines = stripAnsi(frame).split("\n");

    expect(lines).toContain("line 1");
    expect(lines).toContain("line 2");
    expect(lines).not.toContain("line 4");
  });
});

function stripAnsi(value: string): string {
  return value.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, "");
}
