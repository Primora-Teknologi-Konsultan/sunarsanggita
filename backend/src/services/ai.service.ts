import { env } from "../config/env.js";
import { AppError } from "../errors/app-error.js";

type AiResponse = Record<string, unknown>;

export type IntentClassification = {
  classification: string;
  model: string | null;
  confidence: number | null;
  isOutOfDomain: boolean;
  needsManualReview: boolean;
  suggestedAction: string | null;
};

const pickString = (payload: AiResponse, keys: string[]): string | null => {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
};

export const aiService = {
  isConfigured: () => Boolean(env.aiServiceBaseUrl),

  async classifyIntent(text: string): Promise<IntentClassification> {
    if (!this.isConfigured()) throw new AppError(503, "AI service belum dikonfigurasi");

    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    if (env.aiServiceToken) {
      headers["X-Internal-Key"] = env.aiServiceToken;
    }

    const response = await fetch(`${env.aiServiceBaseUrl}${env.aiServiceClassifyPath}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(15_000),
    });

    const raw = await response.text();
    let payload: AiResponse = {};
    try { payload = raw ? JSON.parse(raw) as AiResponse : {}; } catch { /* response text is retained below */ }

    if (!response.ok) {
      const detail = pickString(payload, ["detail", "message", "error"]) ?? raw.slice(0, 300);
      throw new Error(`AI service HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
    }

    const classification = pickString(payload, ["intent", "label", "classification", "prediction", "category"]);
    if (!classification) {
      throw new Error("Respons AI service tidak memuat label klasifikasi");
    }

    const model = pickString(payload, ["model_name", "model", "modelVersion", "version"]);
    const confidence = typeof payload.confidence === "number" && Number.isFinite(payload.confidence)
      ? payload.confidence
      : null;
    const isOutOfDomain = Boolean(payload.is_out_of_domain);
    const needsManualReview = Boolean(payload.needs_manual_review);
    const suggestedAction = pickString(payload, ["suggested_action", "suggestedAction"]);
    return {
      classification,
      model,
      confidence,
      isOutOfDomain,
      needsManualReview,
      suggestedAction,
    };
  },
};
