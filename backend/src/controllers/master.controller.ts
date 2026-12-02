import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { Prisma, UserRole } from "@prisma/client";
import { AppError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";
import { created, ok, removed, updated } from "../utils/crud-response.js";

const idOf = (req: Request) => req.params.id as string;
const teacherInclude = {
  user: { select: { id: true, name: true, email: true, isActive: true } },
  instruments: { include: { instrument: true } },
} satisfies Prisma.TeacherInclude;

export const instrumentController = {
  async list(_req: Request, res: Response) {
    return ok(res, await prisma.instrument.findMany({ orderBy: { name: "asc" } }));
  },
  async get(req: Request, res: Response) {
    const data = await prisma.instrument.findUnique({ where: { id: idOf(req) } });
    if (!data) throw new AppError(404, "Instrumen tidak ditemukan");
    return ok(res, data);
  },
  async create(req: Request, res: Response) {
    return created(res, "Instrumen berhasil dibuat", await prisma.instrument.create({ data: req.body }));
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.instrument.findUnique({ where: { id } })) throw new AppError(404, "Instrumen tidak ditemukan");
    return updated(res, "Instrumen berhasil diperbarui", await prisma.instrument.update({ where: { id }, data: req.body }));
  },
  async remove(req: Request, res: Response) {
    const id = idOf(req);
    const used = await prisma.scheduleSlot.count({ where: { instrumentId: id } });
    if (used) throw new AppError(409, "Instrumen sudah digunakan pada jadwal dan tidak boleh dihapus");
    const exists = await prisma.instrument.findUnique({ where: { id } });
    if (!exists) throw new AppError(404, "Instrumen tidak ditemukan");
    await prisma.instrument.delete({ where: { id } });
    return removed(res);
  },
};

export const studioController = {
  async list(_req: Request, res: Response) {
    return ok(res, await prisma.studio.findMany({ orderBy: { name: "asc" } }));
  },
  async get(req: Request, res: Response) {
    const data = await prisma.studio.findUnique({ where: { id: idOf(req) } });
    if (!data) throw new AppError(404, "Studio tidak ditemukan");
    return ok(res, data);
  },
  async create(req: Request, res: Response) {
    return created(res, "Studio berhasil dibuat", await prisma.studio.create({ data: req.body }));
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    const current = await prisma.studio.findUnique({ where: { id } });
    if (!current) throw new AppError(404, "Studio tidak ditemukan");
    if (req.body.maxCapacity) {
      const largestSlot = await prisma.scheduleSlot.aggregate({ where: { studioId: id }, _max: { capacity: true } });
      if ((largestSlot._max.capacity ?? 0) > req.body.maxCapacity) {
        throw new AppError(409, `Kapasitas tidak boleh lebih kecil dari slot yang sudah ada (${largestSlot._max.capacity})`);
      }
    }
    return updated(res, "Studio berhasil diperbarui", await prisma.studio.update({ where: { id }, data: req.body }));
  },
  async remove(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.studio.findUnique({ where: { id } })) throw new AppError(404, "Studio tidak ditemukan");
    if (await prisma.scheduleSlot.count({ where: { studioId: id } })) {
      throw new AppError(409, "Studio sudah digunakan pada jadwal; nonaktifkan studio sebagai gantinya");
    }
    await prisma.studio.delete({ where: { id } });
    return removed(res);
  },
};

export const guardianController = {
  async list(_req: Request, res: Response) {
    return ok(res, await prisma.guardian.findMany({ include: { students: true }, orderBy: { name: "asc" } }));
  },
  async get(req: Request, res: Response) {
    const data = await prisma.guardian.findUnique({ where: { id: idOf(req) }, include: { students: true } });
    if (!data) throw new AppError(404, "Wali tidak ditemukan");
    return ok(res, data);
  },
  async create(req: Request, res: Response) {
    return created(res, "Wali berhasil dibuat", await prisma.guardian.create({ data: req.body }));
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.guardian.findUnique({ where: { id } })) throw new AppError(404, "Wali tidak ditemukan");
    return updated(res, "Wali berhasil diperbarui", await prisma.guardian.update({ where: { id }, data: req.body }));
  },
  async remove(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.guardian.findUnique({ where: { id } })) throw new AppError(404, "Wali tidak ditemukan");
    if (await prisma.student.count({ where: { guardianId: id } })) throw new AppError(409, "Wali yang memiliki siswa tidak boleh dihapus");
    await prisma.guardian.delete({ where: { id } });
    return removed(res);
  },
};

export const studentController = {
  async list(_req: Request, res: Response) {
    return ok(res, await prisma.student.findMany({ include: { guardian: true }, orderBy: { name: "asc" } }));
  },
  async get(req: Request, res: Response) {
    const data = await prisma.student.findUnique({ where: { id: idOf(req) }, include: { guardian: true } });
    if (!data) throw new AppError(404, "Siswa tidak ditemukan");
    return ok(res, data);
  },
  async create(req: Request, res: Response) {
    if (!await prisma.guardian.findUnique({ where: { id: req.body.guardianId } })) throw new AppError(404, "Wali tidak ditemukan");
    return created(res, "Siswa berhasil dibuat", await prisma.student.create({ data: req.body, include: { guardian: true } }));
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.student.findUnique({ where: { id } })) throw new AppError(404, "Siswa tidak ditemukan");
    if (req.body.guardianId && !await prisma.guardian.findUnique({ where: { id: req.body.guardianId } })) throw new AppError(404, "Wali tidak ditemukan");
    return updated(res, "Siswa berhasil diperbarui", await prisma.student.update({ where: { id }, data: req.body, include: { guardian: true } }));
  },
  async remove(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.student.findUnique({ where: { id } })) throw new AppError(404, "Siswa tidak ditemukan");
    if (await prisma.enrollment.count({ where: { studentId: id } })) throw new AppError(409, "Siswa memiliki riwayat pendaftaran; ubah status menjadi NONAKTIF");
    await prisma.student.delete({ where: { id } });
    return removed(res);
  },
};

export const teacherController = {
  async list(_req: Request, res: Response) {
    return ok(res, await prisma.teacher.findMany({ include: teacherInclude, orderBy: { user: { name: "asc" } } }));
  },
  async get(req: Request, res: Response) {
    const data = await prisma.teacher.findUnique({ where: { id: idOf(req) }, include: teacherInclude });
    if (!data) throw new AppError(404, "Pengajar tidak ditemukan");
    return ok(res, data);
  },
  async create(req: Request, res: Response) {
    const { name, email, password, whatsapp, instrumentIds } = req.body;
    const instruments = await prisma.instrument.count({ where: { id: { in: instrumentIds }, isActive: true } });
    if (instruments !== instrumentIds.length) throw new AppError(400, "Satu atau lebih instrumen tidak valid atau tidak aktif");
    const data = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 12), role: UserRole.PENGAJAR } });
      return tx.teacher.create({
        data: { userId: user.id, whatsapp, instruments: { create: instrumentIds.map((instrumentId: string) => ({ instrumentId })) } },
        include: teacherInclude,
      });
    });
    return created(res, "Pengajar berhasil dibuat", data);
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    const current = await prisma.teacher.findUnique({ where: { id } });
    if (!current) throw new AppError(404, "Pengajar tidak ditemukan");
    const { name, email, password, whatsapp, isActive, instrumentIds } = req.body;
    if (instrumentIds) {
      const count = await prisma.instrument.count({ where: { id: { in: instrumentIds }, isActive: true } });
      if (count !== instrumentIds.length) throw new AppError(400, "Satu atau lebih instrumen tidak valid atau tidak aktif");
    }
    const data = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: current.userId },
        data: { name, email, isActive, passwordHash: password ? await bcrypt.hash(password, 12) : undefined },
      });
      if (instrumentIds) {
        await tx.teacherInstrument.deleteMany({ where: { teacherId: id } });
        await tx.teacherInstrument.createMany({ data: instrumentIds.map((instrumentId: string) => ({ teacherId: id, instrumentId })) });
      }
      return tx.teacher.update({ where: { id }, data: { whatsapp, isActive }, include: teacherInclude });
    });
    return updated(res, "Pengajar berhasil diperbarui", data);
  },
  async remove(req: Request, res: Response) {
    const id = idOf(req);
    const teacher = await prisma.teacher.findUnique({ where: { id } });
    if (!teacher) throw new AppError(404, "Pengajar tidak ditemukan");
    if (await prisma.scheduleSlot.count({ where: { teacherId: id } })) {
      throw new AppError(409, "Pengajar memiliki riwayat jadwal; nonaktifkan pengajar sebagai gantinya");
    }
    await prisma.$transaction([
      prisma.teacher.delete({ where: { id } }),
      prisma.user.delete({ where: { id: teacher.userId } }),
    ]);
    return removed(res);
  },
};
