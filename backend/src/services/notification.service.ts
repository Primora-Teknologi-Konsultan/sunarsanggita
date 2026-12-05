import { NotificationStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { wahaService } from "./waha.service.js";

export const notificationService = {
  async processDue(mode: "mock" | "waha") {
    const due = await prisma.notification.findMany({
      where: { status: NotificationStatus.TERJADWAL, scheduledAt: { lte: new Date() } },
      orderBy: { scheduledAt: "asc" },
      take: 100,
    });
    let processed = 0;
    let failed = 0;
    for (const item of due) {
      const claim = await prisma.notification.updateMany({
        where: { id: item.id, status: NotificationStatus.TERJADWAL },
        data: { status: NotificationStatus.DIPROSES, attemptCount: { increment: 1 }, errorMessage: null },
      });
      if (!claim.count) continue;
      try {
        const result = mode === "waha"
          ? await wahaService.sendText(item.targetPhone, item.message)
          : { messageId: `mock-${item.id}` };
        await prisma.notification.update({
          where: { id: item.id },
          data: {
            status: NotificationStatus.TERKIRIM,
            sentAt: new Date(),
            externalMessageId: result.messageId,
          },
        });
        processed += 1;
      } catch (error) {
        await prisma.notification.update({
          where: { id: item.id },
          data: {
            status: NotificationStatus.GAGAL,
            errorMessage: (error instanceof Error ? error.message : "Pengiriman WAHA gagal").slice(0, 1000),
          },
        });
        failed += 1;
      }
    }
    return { processed, failed, total: processed + failed };
  },
};
