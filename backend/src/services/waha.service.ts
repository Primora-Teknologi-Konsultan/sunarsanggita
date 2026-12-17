import { env } from "../config/env.js";
import { AppError } from "../errors/app-error.js";

type WahaResponse = Record<string, unknown>;

const normalizePhone = (phone: string): string => {
  const digits = phone.replace(/\D/g, "");
  if (!/^\d{8,15}$/.test(digits)) throw new AppError(400, "Nomor WhatsApp tujuan tidak valid");
  return `${digits}@c.us`;
};

const extractMessageId = (payload: WahaResponse): string | undefined => {
  if (typeof payload.id === "string") return payload.id;
  const key = payload.key as Record<string, unknown> | undefined;
  if (typeof key?.id === "string") return key.id;
  const data = payload._data as Record<string, unknown> | undefined;
  const dataId = data?.id as Record<string, unknown> | undefined;
  return typeof dataId?.id === "string" ? dataId.id : undefined;
};

export const wahaService = {
  isConfigured: () => Boolean(env.wahaBaseUrl && env.wahaApiKey),

  // WhatsApp dapat mengirim kode samaran "@lid" sebagai pengirim; WAHA menerjemahkannya ke nomor asli.
  async phoneFromLid(lid: string): Promise<string | null> {
    if (!this.isConfigured()) return null;
    try {
      const response = await fetch(`${env.wahaBaseUrl}/api/${env.wahaSession}/lids/${encodeURIComponent(lid)}`, {
        headers: { Accept: "application/json", "X-Api-Key": env.wahaApiKey },
        signal: AbortSignal.timeout(10_000),
      });
      const payload = response.ok ? await response.json() as { pn?: unknown } : {};
      return typeof payload.pn === "string" ? payload.pn : null;
    } catch (error) {
      console.error("Gagal menerjemahkan lid WhatsApp:", error);
      return null;
    }
  },

  async sendText(phone: string, text: string): Promise<{ messageId?: string }> {
    if (!this.isConfigured()) throw new AppError(503, "WAHA belum dikonfigurasi");
    const response = await fetch(`${env.wahaBaseUrl}/api/sendText`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Api-Key": env.wahaApiKey,
      },
      body: JSON.stringify({ session: env.wahaSession, chatId: normalizePhone(phone), text }),
      signal: AbortSignal.timeout(15_000),
    });
    const raw = await response.text();
    let payload: WahaResponse = {};
    try { payload = raw ? JSON.parse(raw) as WahaResponse : {}; } catch { /* response text is retained below */ }
    if (!response.ok) {
      const detail = typeof payload.message === "string" ? payload.message : raw.slice(0, 300);
      throw new Error(`WAHA HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
    }
    return { messageId: extractMessageId(payload) };
  },
};
