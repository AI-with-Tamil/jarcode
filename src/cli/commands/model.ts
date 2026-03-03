import type { ResolvedConfig } from "../../config/types";
import { createProvider } from "../../providers/registry";
import type { LLMProvider } from "../../providers/interface";

/** Updates the active model for the current session. */
export function switchModel(
  config: ResolvedConfig,
  modelId: string,
): { config: ResolvedConfig; provider: LLMProvider } {
  const nextConfig: ResolvedConfig = {
    ...config,
    model: modelId,
  };

  return {
    config: nextConfig,
    provider: createProvider(nextConfig),
  };
}
