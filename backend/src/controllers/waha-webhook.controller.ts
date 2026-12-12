import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { NotificationStatus } from "@prisma/client";
import { env } from "../config/env.js";
import { AppError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";
import { guardianMessageService } from "../services/guardian-message.service.js";

type WahaWebhook = {
  id?: string;
  timestamp?: number;
  event?: string;
  session?: string;
  payload?: { id?: string; ackName?: string; [key: string]: unknown };
};

const verifyHmac = (req: Request): void => {
  if (!env.wahaWebhookHmacKey) throw new AppError(503, "HMAC webhook WAHA belum dikonfigurasi");
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  const supplied = req.header("X-Webhook-Hmac") ?? "";
  const algorithm = (req.header("X-Webhook-Hmac-Algorithm") ?? "").toLowerCase();
  if (!rawBody || algorithm !== "sha512" || !/^[a-f\d]{128}$/i.test(supplied)) {
    throw new AppError(401, "Signature webhook WAHA tidak valid");
  }
  const expected = createHmac("sha512", env.wahaWebhookHmacKey).update(rawBody).digest();
  const actual = Buffer.from(supplied, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new AppError(401, "Signature webhook WAHA tidak valid");
  }
};

export const wahaWebhookController = {
  async receive(req: Request, res: Response) {
    verifyHmac(req);
    const timestamp = Number(req.header("X-Webhook-Timestamp"));
    if (Number.isFinite(timestamp) && Math.abs(Date.now() - timestamp) > 5 * 60_000) {
      throw new AppError(401, "Webhook WAHA sudah kedaluwarsa");
    }
    const event = req.body as WahaWebhook;
    if (event.session !== env.wahaSession) throw new AppError(400, "Session webhook WAHA tidak dikenal");

    if (event.event === "message") {
      await guardianMessageService.recordAndClassifyIncoming({
        session: event.session,
        eventTimestamp: event.timestamp,
        payload: event.payload,
      });
    } else if (event.event === "message.ack" && event.payload?.id && event.payload.ackName === "ERROR") {
      await prisma.notification.updateMany({
        where: { externalMessageId: event.payload.id },
        data: { status: NotificationStatus.GAGAL, errorMessage: "WAHA melaporkan kegagalan pengiriman" },
      });
    }
    res.status(202).json({ success: true, event: event.event ?? "unknown" });
  },
};
