import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import { MockProvider } from "./mock";
import { OpenAIProvider } from "./openai";
import type { LLMProvider } from "./interface";
import type { ResolvedConfig } from "../config/types";

type CreateProviderOptions = {
  demo?: boolean;
};

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const LEGACY_ANTHROPIC_DEFAULT_MODEL = "claude-sonnet-4-20250514";

/** Creates the active LLM provider from resolved config. */
export function createProvider(
  config: ResolvedConfig,
  options: CreateProviderOptions = {},
): LLMProvider {
  if (options.demo) {
    return new MockProvider();
  }

  if (config.provider === "anthropic") {
    const apiKey = config.apiKeys.anthropic;
    if (!apiKey) {
      throw new Error("Missing Anthropic API key");
    }

    return new AnthropicProvider({
      apiKey,
      modelId: config.model,
    });
  }

  if (config.provider === "openai") {
    const apiKey = config.apiKeys.openai;
    if (!apiKey) {
      throw new Error("Missing OpenAI API key");
    }

    return new OpenAIProvider({
      apiKey,
      modelId: config.model,
    });
  }

  if (config.provider === "gemini") {
    const apiKey = config.apiKeys.gemini;
    if (!apiKey) {
      throw new Error("Missing Gemini API key");
    }

    return new GeminiProvider({
      apiKey,
      modelId: resolveGeminiModel(config.model),
    });
  }

  throw new Error(`Provider "${config.provider}" is not implemented yet`);
}

function resolveGeminiModel(modelId: string): string {
  if (modelId.length === 0 || modelId === LEGACY_ANTHROPIC_DEFAULT_MODEL) {
    return DEFAULT_GEMINI_MODEL;
  }

  return modelId;
}
