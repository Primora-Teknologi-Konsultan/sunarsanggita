import type { Request, Response } from "express";
import { EnrollmentStatus, LocationType, ScheduleStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

const activeEnrollmentStatuses = [EnrollmentStatus.TERDAFTAR, EnrollmentStatus.HADIR, EnrollmentStatus.TIDAK_HADIR];

export const capacityController = {
  async studios(req: Request, res: Response) {
    const date = req.query.date as string;
    const startTime = req.query.startTime as string;
    const startsAt = new Date(`${date}T${startTime}:00+08:00`);
    const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
    const studios = await prisma.studio.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
    const data = await Promise.all(studios.map(async (studio) => {
      const used = await prisma.enrollment.count({
        where: {
          status: { in: activeEnrollmentStatuses },
          schedule: {
            studioId: studio.id,
            locationType: LocationType.STUDIO,
            status: { in: [ScheduleStatus.DIBUKA, ScheduleStatus.DITUTUP] },
            startsAt: { lt: endsAt },
            endsAt: { gt: startsAt },
          },
        },
      });
      return {
        studioId: studio.id,
        name: studio.name,
        used,
        capacity: studio.maxCapacity,
        remaining: Math.max(0, studio.maxCapacity - used),
        isFull: used >= studio.maxCapacity,
      };
    }));
    res.json({ success: true, data: { date, startTime, endTime: endsAt.toLocaleTimeString("en-GB", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit" }), studios: data } });
  },
};
