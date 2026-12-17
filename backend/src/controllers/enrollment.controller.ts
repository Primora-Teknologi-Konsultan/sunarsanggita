import { scheduleService } from "../services/schedule.service.js";
import type { Request, Response } from "express";
import { AttendanceStatus, ConfirmationStatus, NotificationType, RecipientType, UserRole } from "@prisma/client";
import { env } from "../config/env.js";
import { AppError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";

export const enrollmentController = {
  async transfer(req: Request, res: Response) {
    const data = await scheduleService.transferEnrollment(
      req.params.id as string, req.body.targetScheduleId, req.auth!.userId, req.body.reason,
    );
    res.json({ success: true, data });
  },
  async get(req: Request, res: Response) {
    const isTeacher = req.auth?.role === UserRole.PENGAJAR;
    const data = await prisma.enrollment.findUnique({
      where: { id: req.params.id as string },
      include: {
        student: isTeacher
          ? { select: { id: true, name: true, nickname: true, status: true } }
          : { include: { guardian: true } },
        schedule: true,
      },
    });
    if (!data) throw new AppError(404, "Pendaftaran tidak ditemukan");
    if (isTeacher && data.schedule.teacherId !== req.auth?.teacherId) {
      throw new AppError(403, "Pengajar hanya dapat melihat pendaftaran pada jadwal miliknya");
    }
    res.json({ success: true, data });
  },
  async updateConfirmation(req: Request, res: Response) {
    const id = req.params.id as string;
    const current = await prisma.enrollment.findUnique({
      where: { id }, include: { student: { include: { guardian: true } }, schedule: { include: { teacher: true } } },
    });
    if (!current) throw new AppError(404, "Pendaftaran tidak ditemukan");
    if (req.auth?.role === UserRole.PENGAJAR && current.schedule.teacherId !== req.auth.teacherId) {
      throw new AppError(403, "Pengajar hanya dapat melihat konfirmasi pada jadwal miliknya");
    }
    const confirmationStatus = req.body.confirmationStatus as ConfirmationStatus;
    if (current.confirmationStatus === ConfirmationStatus.DIBATALKAN && confirmationStatus !== ConfirmationStatus.DIBATALKAN) {
      throw new AppError(409, "Pendaftaran yang sudah dibatalkan tidak dapat diaktifkan lewat konfirmasi; daftarkan ulang melalui alur pendaftaran");
    }
    const data = await prisma.$transaction(async (tx) => {
      const result = await tx.enrollment.update({ where: { id }, data: { confirmationStatus } });
      if (confirmationStatus === ConfirmationStatus.DIBATALKAN && current.confirmationStatus !== ConfirmationStatus.DIBATALKAN) {
        await tx.notification.deleteMany({
          where: { enrollmentId: id, type: NotificationType.PENGINGAT, status: "TERJADWAL" },
        });
        const studentContact = current.student.guardian?.whatsapp ?? current.student.whatsapp;
        if (studentContact) await tx.notification.create({
          data: {
            scheduleId: current.scheduleId, enrollmentId: id,
            type: NotificationType.PEMBATALAN, recipient: current.student.guardian ? RecipientType.WALI : RecipientType.SISWA,
            targetPhone: studentContact, channel: env.notificationChannel,
            message: `Pendaftaran ${current.student.name} telah dibatalkan.`, scheduledAt: new Date(),
          },
        });
        await tx.notification.create({
          data: {
            scheduleId: current.scheduleId, enrollmentId: id,
            type: NotificationType.PEMBATALAN, recipient: RecipientType.PENGAJAR,
            targetPhone: current.schedule.teacher.whatsapp, channel: env.notificationChannel,
            message: `Pendaftaran ${current.student.name} pada sesi Anda telah dibatalkan.`, scheduledAt: new Date(),
          },
        });
      }
      return result;
    });
    res.json({ success: true, message: "Status konfirmasi berhasil diperbarui", data });
  },
  async updateAttendance(req: Request, res: Response) {
    const id = req.params.id as string;
    const current = await prisma.enrollment.findUnique({
      where: { id }, include: { schedule: true },
    });
    if (!current) throw new AppError(404, "Pendaftaran tidak ditemukan");
    if (req.auth?.role === UserRole.PENGAJAR && current.schedule.teacherId !== req.auth.teacherId) {
      throw new AppError(403, "Pengajar hanya dapat mengubah kehadiran pada jadwal miliknya");
    }
    if (current.confirmationStatus === ConfirmationStatus.DIBATALKAN) {
      throw new AppError(409, "Kehadiran tidak dapat dicatat untuk pendaftaran yang dibatalkan");
    }
    const attendanceStatus = req.body.attendanceStatus as AttendanceStatus;
    const data = await prisma.enrollment.update({ where: { id }, data: { attendanceStatus } });
    res.json({ success: true, message: "Status kehadiran berhasil diperbarui", data });
  },
};
