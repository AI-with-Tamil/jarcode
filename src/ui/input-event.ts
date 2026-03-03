export type InputEvent =
  | { type: "backspace" }
  | { type: "interrupt" }
  | { type: "submit" }
  | { type: "scroll"; delta: number }
  | { type: "text"; value: string }
  | { type: "ignored" };

const PAGE_SIZE = 8;

/** Parses raw terminal input into UI events. */
export function parseInputEvent(value: string): InputEvent {
  if (value === "\u0003") {
    return { type: "interrupt" };
  }

  if (value === "\r" || value === "\n") {
    return { type: "submit" };
  }

  if (value === "\u007F") {
    return { type: "backspace" };
  }

  if (value === "\u001B[A") {
    return { type: "scroll", delta: 1 };
  }

  if (value === "\u001B[B") {
    return { type: "scroll", delta: -1 };
  }

  if (value === "\u001B[5~") {
    return { type: "scroll", delta: PAGE_SIZE };
  }

  if (value === "\u001B[6~") {
    return { type: "scroll", delta: -PAGE_SIZE };
  }

  if (/[\u001B-\u001F]/.test(value)) {
    return { type: "ignored" };
  }

  return { type: "text", value };
}
