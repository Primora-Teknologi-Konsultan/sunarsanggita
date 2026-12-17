import { Prisma, type GuardianMessage } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { aiService } from "./ai.service.js";

type WahaMessagePayload = {
  id?: string;
  from?: string;
  fromMe?: boolean;
  body?: string;
  timestamp?: number;
  key?: { id?: string };
  _data?: { id?: { id?: string } };
  [key: string]: unknown;
};

const isGroupOrBroadcast = (from: unknown): boolean =>
  typeof from === "string" && (from.endsWith("@g.us") || from.endsWith("@broadcast"));

const normalizeSenderPhone = (from: unknown): string | null => {
  if (typeof from !== "string" || isGroupOrBroadcast(from)) return null;
  const localPart = from.split("@")[0]?.split(":")[0] ?? "";
  let digits = localPart.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return /^\d{8,15}$/.test(digits) ? digits : null;
};

const extractExternalMessageId = (payload: WahaMessagePayload): string | null => {
  const candidates = [payload.id, payload.key?.id, payload._data?.id?.id];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return null;
};

const resolveReceivedAt = (payloadTimestamp: unknown, eventTimestamp: unknown): Date => {
  for (const raw of [payloadTimestamp, eventTimestamp]) {
    const num = typeof raw === "number" ? raw : Number(raw);
    if (Number.isFinite(num) && num > 0) {
      return new Date(num < 1e12 ? num * 1000 : num);
    }
  }
  return new Date();
};

const findOrCreateMessage = async (data: {
  guardianId: string | null;
  wahaSession: string;
  externalMessageId: string;
  body: string;
  receivedAt: Date;
}): Promise<GuardianMessage> => {
  const existing = await prisma.guardianMessage.findUnique({
    where: {
      wahaSession_externalMessageId: {
        wahaSession: data.wahaSession,
        externalMessageId: data.externalMessageId,
      },
    },
  });
  if (existing) return existing;

  try {
    return await prisma.guardianMessage.create({ data });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const concurrent = await prisma.guardianMessage.findUnique({
        where: {
          wahaSession_externalMessageId: {
            wahaSession: data.wahaSession,
            externalMessageId: data.externalMessageId,
          },
        },
      });
      if (concurrent) return concurrent;
    }
    throw error;
  }
};

export const guardianMessageService = {
  async recordAndClassifyIncoming(params: {
    session: string;
    eventTimestamp?: number;
    payload?: WahaMessagePayload;
  }): Promise<GuardianMessage | null> {
    const payload = params.payload;
    if (!payload || payload.fromMe === true || isGroupOrBroadcast(payload.from)) {
      return null;
    }

    const externalMessageId = extractExternalMessageId(payload);
    const body = typeof payload.body === "string" ? payload.body.trim() : "";
    if (!externalMessageId || !body) {
      return null;
    }

    const senderPhone = normalizeSenderPhone(payload.from);
    const guardian = senderPhone
      ? await prisma.guardian.findUnique({ where: { whatsapp: senderPhone }, select: { id: true } })
      : null;

    const message = await findOrCreateMessage({
      guardianId: guardian?.id ?? null,
      wahaSession: params.session,
      externalMessageId,
      body,
      receivedAt: resolveReceivedAt(payload.timestamp, params.eventTimestamp),
    });

    if (message.classification || !aiService.isConfigured()) {
      return message;
    }

    try {
      const result = await aiService.classifyIntent(message.body);
      return await prisma.guardianMessage.update({
        where: { id: message.id },
        data: {
          classification: result.classification,
          model: result.model,
          needsManualReview: result.needsManualReview,
          suggestedAction: result.suggestedAction,
          classifiedAt: new Date(),
        },
      });
    } catch (error) {
      console.error("Klasifikasi pesan wali gagal:", error);
      return message;
    }
  },
};
