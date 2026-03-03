import chalk from "chalk";
import { createTwoFilesPatch } from "diff";

/** Creates a unified diff string for a file change. */
export function createUnifiedDiff(
  filePath: string,
  before: string,
  after: string,
): string {
  return createTwoFilesPatch(filePath, filePath, before, after, "before", "after");
}

/** Applies terminal colors to a unified diff string. */
export function colorizeDiff(diffText: string): string {
  return diffText
    .split("\n")
    .map((line) => colorizeDiffLine(line))
    .join("\n");
}

function colorizeDiffLine(line: string): string {
  if (line.startsWith("+++ ") || line.startsWith("--- ")) {
    return chalk.cyan(line);
  }

  if (line.startsWith("@@")) {
    return chalk.yellow(line);
  }

  if (line.startsWith("+") && !line.startsWith("+++")) {
    return chalk.green(line);
  }

  if (line.startsWith("-") && !line.startsWith("---")) {
    return chalk.red(line);
  }

  return line;
}
