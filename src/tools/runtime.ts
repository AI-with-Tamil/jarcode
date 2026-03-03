export type DiffApprovalFn = (
  message: string,
  diffText: string,
) => Promise<boolean>;

export type CommandApprovalFn = (
  message: string,
  command: string,
) => Promise<boolean>;

export type FetchUrlFn = (url: string) => Promise<string>;

export type ToolRuntimeOptions = {
  cwd: string;
  yolo: boolean;
  verbose: boolean;
  approveDiff: DiffApprovalFn;
  approveCommand: CommandApprovalFn;
  commandOutputLimit: number;
  fetchUrl: FetchUrlFn;
};
