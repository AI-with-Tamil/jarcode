type ScreenFrame = {
  bodyLines: string[];
  bodyOffset?: number;
  infoText: string;
  inputText: string;
  statusLines: string[];
  titleLines: string[];
};

type ScreenSize = {
  columns: number;
  rows: number;
};

type ScreenStream = {
  columns?: number;
  rows?: number;
  write(chunk: string): boolean;
};

const ALT_SCREEN_OFF = "\u001B[?1049l";
const ALT_SCREEN_ON = "\u001B[?1049h";
const CLEAR_SCREEN = "\u001B[2J";
const CURSOR_HOME = "\u001B[H";
const HIDE_CURSOR = "\u001B[?25l";
const SHOW_CURSOR = "\u001B[?25h";

/** Creates the terminal screen controller for the custom UI runtime. */
export function createScreenController(stream: ScreenStream) {
  return {
    render(frame: ScreenFrame): void {
      stream.write(buildScreenFrame(frame, getScreenSize(stream)));
    },
    start(): void {
      stream.write(`${ALT_SCREEN_ON}${HIDE_CURSOR}${CLEAR_SCREEN}${CURSOR_HOME}`);
    },
    stop(): void {
      stream.write(`${SHOW_CURSOR}${ALT_SCREEN_OFF}`);
    },
  };
}

/** Builds the visible screen buffer from the current frame state. */
export function buildScreenFrame(frame: ScreenFrame, size: ScreenSize): string {
  const titleLines = wrapLines(frame.titleLines, size.columns);
  const bodyLines = wrapLines(frame.bodyLines, size.columns);
  const infoLines = wrapLines(buildInfoLines(frame.infoText, size.columns), size.columns);
  const inputLines = wrapLines(buildInputLines(frame.inputText, size.columns), size.columns);
  const statusLines = wrapLines(frame.statusLines, size.columns);
  const availableBodyRows = Math.max(
    0,
    size.rows
      - titleLines.length
      - infoLines.length
      - inputLines.length
      - statusLines.length,
  );
  const visibleBody = sliceVisibleBody(
    bodyLines,
    availableBodyRows,
    frame.bodyOffset ?? 0,
  );
  const lines = [
    ...titleLines,
    ...infoLines,
    ...blankLines(Math.max(0, availableBodyRows - visibleBody.length)),
    ...visibleBody,
    ...inputLines,
    ...statusLines,
  ];

  return `${CLEAR_SCREEN}${CURSOR_HOME}${lines.join("\n")}`;
}

function sliceVisibleBody(
  lines: string[],
  bodyRows: number,
  bodyOffset: number,
): string[] {
  if (bodyRows === 0) {
    return [];
  }

  const safeOffset = Math.max(0, Math.min(bodyOffset, Math.max(0, lines.length - 1)));
  const end = Math.max(0, lines.length - safeOffset);
  const start = Math.max(0, end - bodyRows);
  return lines.slice(start, end);
}

function buildInfoLines(text: string, width: number): string[] {
  const innerWidth = Math.max(0, width - 2);
  return [
    `┌${"─".repeat(innerWidth)}┐`,
    `│${padLine(text, innerWidth)}│`,
    `└${"─".repeat(innerWidth)}┘`,
    "",
  ];
}

function buildInputLines(text: string, width: number): string[] {
  const innerWidth = Math.max(0, width - 2);
  return [
    `┌${"─".repeat(innerWidth)}┐`,
    `│${padLine(text, innerWidth)}│`,
    `└${"─".repeat(innerWidth)}┘`,
  ];
}

function blankLines(count: number): string[] {
  return Array.from({ length: count }, () => "");
}

function getScreenSize(stream: ScreenStream): ScreenSize {
  return {
    columns: stream.columns ?? 80,
    rows: stream.rows ?? 24,
  };
}

function wrapLines(lines: string[], width: number): string[] {
  return lines.flatMap((line) => wrapLine(line, width));
}

function wrapLine(line: string, width: number): string[] {
  if (width <= 0) {
    return [""];
  }

  if (visibleWidth(line) <= width) {
    return [line];
  }

  const parts: string[] = [];
  let buffer = "";
  for (const char of line) {
    const next = `${buffer}${char}`;
    if (visibleWidth(next) > width) {
      parts.push(buffer);
      buffer = char;
      continue;
    }

    buffer = next;
  }

  parts.push(buffer);
  return parts;
}

function visibleWidth(value: string): number {
  return stripAnsi(value).length;
}

function padLine(value: string, width: number): string {
  const visible = visibleWidth(value);
  if (visible >= width) {
    return value;
  }

  return `${value}${" ".repeat(width - visible)}`;
}

function stripAnsi(value: string): string {
  return value.replace(/\u001B\[[0-9;?]*[A-Za-z]/g, "");
}
