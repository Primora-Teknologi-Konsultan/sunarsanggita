import type { Request, Response } from "express";
import { NotificationStatus, NotificationType, Prisma, RecipientType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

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
    const due = await prisma.notification.findMany({
      where: { status: NotificationStatus.TERJADWAL, scheduledAt: { lte: new Date() } }, take: 100,
    });
    let processed = 0;
    for (const item of due) {
      const claim = await prisma.notification.updateMany({
        where: { id: item.id, status: NotificationStatus.TERJADWAL },
        data: { status: NotificationStatus.DIPROSES, attemptCount: { increment: 1 } },
      });
      if (!claim.count) continue;
      await prisma.notification.update({
        where: { id: item.id }, data: { status: NotificationStatus.TERKIRIM, sentAt: new Date() },
      });
      processed += 1;
    }
    res.json({ success: true, message: "Notifikasi diproses menggunakan mock sender", data: { processed } });
  },
};
