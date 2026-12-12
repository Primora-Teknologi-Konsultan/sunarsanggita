import type { Request, Response } from "express";
import { NotificationStatus, NotificationType, Prisma, RecipientType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../errors/app-error.js";
import { notificationService } from "../services/notification.service.js";
import { wahaService } from "../services/waha.service.js";

export const notificationController = {
  async list(req: Request, res: Response) {
    const status = req.query.status as NotificationStatus | undefined;
    const type = req.query.type as NotificationType | undefined;
    const recipient = req.query.recipient as RecipientType | undefined;
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;
    const search = String(req.query.search ?? "").trim();
    const where: Prisma.NotificationWhereInput = {
      status,
      type,
      recipient,
      scheduledAt: from || to ? { gte: from, lte: to } : undefined,
      enrollment: search ? { student: { name: { contains: search, mode: "insensitive" } } } : undefined,
    };
    const data = await prisma.notification.findMany({
      where,
      include: {
        schedule: { include: { teacher: true, instrument: true, studio: true } },
        enrollment: { include: { student: { include: { guardian: true } } } },
      },
      orderBy: { scheduledAt: "asc" }, take: 100,
    });
    const grouped = await prisma.notification.groupBy({
      by: ["status"],
      where: { ...where, status: undefined },
      _count: { _all: true },
    });
    const summary = Object.fromEntries(
      Object.values(NotificationStatus).map((item) => [item, grouped.find((row) => row.status === item)?._count._all ?? 0]),
    );
    res.json({ success: true, data, meta: { summary } });
  },
  async processMock(_req: Request, res: Response) {
    const data = await notificationService.processDue("mock");
    res.json({ success: true, message: "Notifikasi diproses menggunakan mock sender", data });
  },
  async processWaha(_req: Request, res: Response) {
    if (!wahaService.isConfigured()) throw new AppError(503, "WAHA belum dikonfigurasi");
    const data = await notificationService.processDue("waha");
    res.json({ success: data.failed === 0, message: "Antrean notifikasi diproses melalui WAHA", data });
  },
  async retry(req: Request, res: Response) {
    const result = await prisma.notification.updateMany({
      where: { id: req.params.id as string, status: NotificationStatus.GAGAL },
      data: {
        status: NotificationStatus.TERJADWAL,
        scheduledAt: new Date(),
        sentAt: null,
        externalMessageId: null,
        errorMessage: null,
      },
    });
    if (!result.count) throw new AppError(409, "Hanya notifikasi gagal yang dapat dicoba ulang");
    res.json({ success: true, message: "Notifikasi dijadwalkan ulang" });
  },
};
