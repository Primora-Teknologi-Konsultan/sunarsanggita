import type { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { AppError } from "../errors/app-error.js";
import { scheduleService } from "../services/schedule.service.js";

export const scheduleController = {
  async list(req: Request, res: Response) {
    const filters = { ...(req.query as Record<string, string>) };
    if (req.auth?.role === UserRole.PENGAJAR) filters.teacherId = req.auth.teacherId!;
    const data = await scheduleService.list(filters);
    res.json({ success: true, data });
  },
  async getById(req: Request, res: Response) {
    const data = await scheduleService.getById(req.params.id as string, req.auth?.role);
    if (req.auth?.role === UserRole.PENGAJAR && data.teacherId !== req.auth.teacherId) {
      throw new AppError(403, "Pengajar hanya dapat melihat jadwal miliknya");
    }
    res.json({ success: true, data });
  },
  async create(req: Request, res: Response) {
    const data = await scheduleService.create({ ...req.body, createdById: req.auth!.userId });
    res.status(201).json({ success: true, message: "Jadwal berhasil dibuat", data });
  },
  async createWithEnrollment(req: Request, res: Response) {
    const data = await scheduleService.createWithEnrollment({ ...req.body, createdById: req.auth!.userId });
    res.status(201).json({ success: true, message: "Jadwal dan pendaftaran siswa berhasil dibuat", data });
  },
  async listRecurring(_req: Request, res: Response) {
    const data = await scheduleService.listRecurring();
    res.json({ success: true, data });
  },
  async createRecurring(req: Request, res: Response) {
    const data = await scheduleService.createRecurringWithEnrollment({ ...req.body, createdById: req.auth!.userId });
    res.status(201).json({ success: true, message: "Jadwal reguler dan seluruh sesi berhasil dibuat", data });
  },
  async createReplacement(req: Request, res: Response) {
    const data = await scheduleService.createReplacement(req.params.id as string, req.body, req.auth!.userId);
    res.status(201).json({ success: true, message: "Sesi pengganti berhasil dibuat", data });
  },
  async history(req: Request, res: Response) {
    const data = await scheduleService.history(req.params.id as string, req.auth?.role);
    if (req.auth?.role === UserRole.PENGAJAR && data.teacherId !== req.auth.teacherId) {
      throw new AppError(403, "Pengajar hanya dapat melihat riwayat jadwal miliknya");
    }
    res.json({ success: true, data: data.auditLogs });
  },
  async update(req: Request, res: Response) {
    const data = await scheduleService.update(req.params.id as string, req.body, req.auth!.userId);
    res.json({ success: true, message: "Jadwal berhasil diperbarui", data });
  },
  async remove(req: Request, res: Response) {
    await scheduleService.remove(req.params.id as string);
    res.status(204).send();
  },
  async enroll(req: Request, res: Response) {
    const data = await scheduleService.enroll(req.params.id as string, req.body.studentId, req.body.type);
    res.status(201).json({ success: true, message: "Murid berhasil didaftarkan", data });
  },
};
