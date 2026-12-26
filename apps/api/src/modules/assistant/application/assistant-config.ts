export const ASSISTANT_CONFIG = Symbol("ASSISTANT_CONFIG");

// These describe the code below, not the deployment, so they are not configurable.
const PROMPT_VERSION = "support-answer-v2";
const RETRIEVAL_STRATEGY_VERSION = "public-text-search-v1";

export interface AssistantConfig {
  groqApiKey: string | undefined;
  groqBaseUrl: string;
  chatModel: string;
  timeoutMs: number;
  retrievalLimit: number;
  maxChunksPerSource: number;
  minimumRelevance: number;
  promptVersion: string;
  retrievalStrategyVersion: string;
}

function positiveInteger(value: string | undefined, fallback: number, name: string): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < 1) throw new Error(`${name} must be a positive integer`);
  return parsed;
}

export function readAssistantConfig(environment: NodeJS.ProcessEnv): AssistantConfig {
  const minimumRelevance = Number(environment.ASSISTANT_MINIMUM_RELEVANCE?.trim() || "0.2");
  if (!Number.isFinite(minimumRelevance) || minimumRelevance < 0 || minimumRelevance > 1) {
    throw new Error("ASSISTANT_MINIMUM_RELEVANCE must be between 0 and 1");
  }
  return {
    groqApiKey: environment.GROQ_API_KEY?.trim() || undefined,
    groqBaseUrl: (environment.GROQ_BASE_URL?.trim() || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
    chatModel: environment.GROQ_CHAT_MODEL?.trim() || "openai/gpt-oss-120b",
    timeoutMs: positiveInteger(environment.ASSISTANT_TIMEOUT_MS, 15000, "ASSISTANT_TIMEOUT_MS"),
    retrievalLimit: positiveInteger(environment.ASSISTANT_RETRIEVAL_LIMIT, 6, "ASSISTANT_RETRIEVAL_LIMIT"),
    maxChunksPerSource: positiveInteger(environment.ASSISTANT_MAX_CHUNKS_PER_SOURCE, 2, "ASSISTANT_MAX_CHUNKS_PER_SOURCE"),
    minimumRelevance,
    promptVersion: PROMPT_VERSION,
    retrievalStrategyVersion: RETRIEVAL_STRATEGY_VERSION
  };
}
