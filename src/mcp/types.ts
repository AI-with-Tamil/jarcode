import type { McpServerConfig } from "../config/types";

export type McpConnection = {
  name: string;
  serverConfig: McpServerConfig;
  status: "connecting" | "connected" | "error" | "disconnected";
};
