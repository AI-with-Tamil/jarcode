import type { Message } from "./types";

/** Builds the provider message list for the current turn. */
export function buildContextMessages(messages: Message[]): Message[] {
  return [...messages];
}
