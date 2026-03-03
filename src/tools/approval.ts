import {
  colorizeDiff,
  promptForCommandApproval,
  promptForDiffApproval,
} from "../ui";

/** Approves a diff-based file change, respecting yolo mode. */
export async function approveFileChange(
  message: string,
  diffText: string,
): Promise<boolean> {
  return promptForDiffApproval(message, colorizeDiff(diffText));
}

/** Approves a shell command, respecting yolo mode. */
export async function approveShellCommand(
  message: string,
  command: string,
): Promise<boolean> {
  return promptForCommandApproval(message, command);
}
