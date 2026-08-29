/**
 * Resolve the App AI model key for a given capability from EAZO_AI_MODELS_JSON,
 * falling back to EAZO_AI_MODEL_KEY and finally a safe default.
 * Server-only helper.
 */
type Capability = "text" | "vision" | "image_generation";

const DEFAULT_MODEL = "google.gemma-3-27b-it";

export function resolveModel(capability: Capability): string {
  try {
    const raw = process.env.EAZO_AI_MODELS_JSON;
    if (raw) {
      const map = JSON.parse(raw) as Partial<Record<Capability, string>>;
      if (map[capability]) return map[capability] as string;
    }
  } catch {
    /* fall through */
  }
  return process.env.EAZO_AI_MODEL_KEY || DEFAULT_MODEL;
}
