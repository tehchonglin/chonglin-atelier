import OpenAI from "openai";

export type AiProvider = "nvidia" | "gemini";

export const DEFAULT_VISION_MODEL =
  process.env.VISION_MODEL?.trim() || "nvidia/nemotron-3.5-super-vl-120b-a12b";

export const DEFAULT_STYLIST_MODEL =
  process.env.STYLIST_MODEL?.trim() || "nvidia/nemotron-3.5-lightning-30b-a3b";

export const DEFAULT_GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

export const VISION_MODEL = DEFAULT_VISION_MODEL;
export const STYLIST_MODEL = DEFAULT_STYLIST_MODEL;

export function detectAiProvider(apiKey: string): AiProvider {
  const trimmed = apiKey.trim();
  if (/^(AIza|AQ\.)/i.test(trimmed)) return "gemini";
  return "nvidia";
}

export function getDefaultModels(provider: AiProvider): {
  visionModel: string;
  stylistModel: string;
} {
  if (provider === "gemini") {
    return {
      visionModel: DEFAULT_GEMINI_MODEL,
      stylistModel: DEFAULT_GEMINI_MODEL,
    };
  }
  return {
    visionModel: DEFAULT_VISION_MODEL,
    stylistModel: DEFAULT_STYLIST_MODEL,
  };
}

export function isNvidiaConfigured(): boolean {
  return Boolean(
    process.env.NVIDIA_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim(),
  );
}

/**
 * Creates an ephemeral per-request OpenAI SDK client targeting either
 * Google Gemini's OpenAI-compatible endpoint or NVIDIA NIM.
 */
export function createAiClient(
  apiKey: string,
  explicitProvider?: AiProvider,
): OpenAI {
  const trimmed = apiKey.trim();
  const provider = explicitProvider ?? detectAiProvider(trimmed);
  return new OpenAI({
    baseURL:
      provider === "gemini"
        ? "https://generativelanguage.googleapis.com/v1beta/openai/"
        : "https://integrate.api.nvidia.com/v1",
    apiKey: trimmed,
  });
}

export const createNvidiaClient = createAiClient;

/**
 * Gemini model IDs get retired. Validates `preferred` against the live model
 * list for this key and otherwise picks the newest general-purpose flash model.
 */
export async function resolveGeminiModel(
  apiKey: string,
  preferred: string,
): Promise<string> {
  try {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/openai/models",
      { headers: { Authorization: `Bearer ${apiKey.trim()}` }, cache: "no-store" },
    );
    if (!res.ok) return preferred;
    const data = (await res.json()) as { data?: { id?: string }[] };
    const ids = (data.data || [])
      .map((m) => String(m.id || "").replace(/^models\//, ""))
      .filter(Boolean);
    if (ids.includes(preferred)) return preferred;

    const score = (id: string) => {
      const m = id.match(/^gemini-(\d+(?:\.\d+)?)-flash$/);
      return m ? parseFloat(m[1]) : -1;
    };
    const best = ids
      .filter((id) => score(id) > 0)
      .sort((a, b) => score(b) - score(a))[0];
    if (best) return best;

    const fallback = ids
      .filter((id) => /^gemini-.*flash/.test(id) && !/(lite|image|tts|live|audio|embed|thinking)/.test(id))
      .sort()
      .reverse()[0];
    return fallback || preferred;
  } catch {
    return preferred;
  }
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
