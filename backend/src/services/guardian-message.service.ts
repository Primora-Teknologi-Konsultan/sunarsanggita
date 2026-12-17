import { ConfirmationStatus, Prisma, ScheduleStatus, type GuardianMessage } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { aiService } from "./ai.service.js";
import { wahaService } from "./waha.service.js";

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

// Sengaja ketat: "tidak hadir", "hadir?" atau kalimat panjang diserahkan ke admin.
const ATTENDING_REPLY = /^(?:(?:iya+|ya|oke|ok|baik|siap)[\s,]+)?hadir(?:[\s,]+(?:kak|bu|pak|min|ya))*[\s.!]*$/i;
const CONFIRM_WINDOW_MS = 48 * 60 * 60 * 1000;

// Hanya mengonfirmasi bila tepat satu jadwal dekat menunggu jawaban dari nomor ini.
const confirmAttendance = async (phone: string): Promise<void> => {
  const now = Date.now();
  const waiting = await prisma.enrollment.findMany({
    where: {
      confirmationStatus: ConfirmationStatus.MENUNGGU,
      schedule: {
        status: { not: ScheduleStatus.DIBATALKAN },
        startsAt: { gt: new Date(now), lte: new Date(now + CONFIRM_WINDOW_MS) },
      },
      student: { OR: [{ guardian: { whatsapp: phone } }, { guardianId: null, whatsapp: phone }] },
    },
    select: { id: true },
    take: 2,
  });
  if (waiting.length !== 1) return;
  await prisma.enrollment.updateMany({
    where: { id: waiting[0]!.id, confirmationStatus: ConfirmationStatus.MENUNGGU },
    data: { confirmationStatus: ConfirmationStatus.DIKONFIRMASI },
  });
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

    const from = typeof payload.from === "string" && payload.from.endsWith("@lid")
      ? await wahaService.phoneFromLid(payload.from)
      : payload.from;
    const senderPhone = normalizeSenderPhone(from);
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

    if (senderPhone && ATTENDING_REPLY.test(body)) {
      await confirmAttendance(senderPhone);
    }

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
