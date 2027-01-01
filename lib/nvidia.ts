import OpenAI from "openai";

export const DEFAULT_VISION_MODEL =
  process.env.VISION_MODEL?.trim() || "nvidia/nemotron-3.5-super-vl-120b-a12b";

export const DEFAULT_STYLIST_MODEL =
  process.env.STYLIST_MODEL?.trim() || "nvidia/nemotron-3.5-lightning-30b-a3b";

export const VISION_MODEL = DEFAULT_VISION_MODEL;
export const STYLIST_MODEL = DEFAULT_STYLIST_MODEL;

export function isNvidiaConfigured(): boolean {
  return Boolean(process.env.NVIDIA_API_KEY?.trim());
}

/**
 * Creates an ephemeral per-request OpenAI SDK client targeting NVIDIA NIM.
 */
export function createNvidiaClient(apiKey: string): OpenAI {
  return new OpenAI({
    baseURL: "https://integrate.api.nvidia.com/v1",
    apiKey: apiKey.trim(),
  });
}

/**
 * Extracts and parses JSON from LLM output, stripping optional reasoning tags
 * (<think>...</think>) and markdown code fences (```json ... ```).
 */
export function extractJson<T>(raw: string): T {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const fenced = withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : withoutThink).trim();

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstObj = candidate.indexOf("{");
    const lastObj = candidate.lastIndexOf("}");
    if (firstObj !== -1 && lastObj > firstObj) {
      return JSON.parse(candidate.slice(firstObj, lastObj + 1)) as T;
    }
    const firstArr = candidate.indexOf("[");
    const lastArr = candidate.lastIndexOf("]");
    if (firstArr !== -1 && lastArr > firstArr) {
      return JSON.parse(candidate.slice(firstArr, lastArr + 1)) as T;
    }
    throw new Error("Model response did not contain valid JSON.");
  }
}
