import { createInterface } from "node:readline/promises";

/** Prompts for command approval in non-TTY flows. */
export async function promptForCommandApproval(
  message: string,
  command: string,
): Promise<boolean> {
  const prompt = [message, command, "Approve? [a]pprove/[d]eny: "]
    .filter((part) => part.length > 0)
    .join("\n");
  return promptForBoolean(prompt);
}

/** Prompts for diff approval in non-TTY flows. */
export async function promptForDiffApproval(
  message: string,
  diffText: string,
): Promise<boolean> {
  return promptForBoolean(`${message}\n${diffText}\nApprove? [a]pprove/[d]eny: `);
}

/** Prompts for a plain line of text in line-mode flows. */
export async function promptForText(prompt: string): Promise<string | null> {
  const reader = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    return await reader.question(prompt);
  } catch {
    return null;
  } finally {
    reader.close();
  }
}

async function promptForBoolean(prompt: string): Promise<boolean> {
  const reader = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const answer = await reader.question(prompt);
    const normalized = answer.trim().toLowerCase();
    return normalized === "a" || normalized === "approve" || normalized === "y" || normalized === "yes";
  } catch {
    return false;
  } finally {
    reader.close();
  }
}
