import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import type { Request, Response } from "express";
import { Prisma, StudentStatus, UserRole } from "@prisma/client";
import { AppError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";
import { created, ok, removed, updated } from "../utils/crud-response.js";

const idOf = (req: Request) => req.params.id as string;
const teacherInclude = {
  user: { select: { id: true, name: true, isActive: true } },
  instruments: { include: { instrument: true } },
  studios: { include: { studio: { include: { branch: true } } } },
} satisfies Prisma.TeacherInclude;
const studentInclude = {
  guardian: true,
  instruments: { include: { instrument: true }, orderBy: { isPrimary: "desc" as const } },
} satisfies Prisma.StudentInclude;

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

export const branchController = {
  async list(_req: Request, res: Response) {
    return ok(res, await prisma.branch.findMany({ include: { studios: true }, orderBy: { name: "asc" } }));
  },
  async get(req: Request, res: Response) {
    const data = await prisma.branch.findUnique({ where: { id: idOf(req) }, include: { studios: true } });
    if (!data) throw new AppError(404, "Cabang tidak ditemukan");
    return ok(res, data);
  },
  async create(req: Request, res: Response) {
    return created(res, "Cabang berhasil dibuat", await prisma.branch.create({ data: req.body }));
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.branch.findUnique({ where: { id } })) throw new AppError(404, "Cabang tidak ditemukan");
    return updated(res, "Cabang berhasil diperbarui", await prisma.branch.update({ where: { id }, data: req.body }));
  },
  async remove(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.branch.findUnique({ where: { id } })) throw new AppError(404, "Cabang tidak ditemukan");
    if (await prisma.studio.count({ where: { branchId: id } })) throw new AppError(409, "Cabang yang memiliki studio/ruang tidak boleh dihapus");
    await prisma.branch.delete({ where: { id } });
    return removed(res);
  },
};

export const studioController = {
  async list(_req: Request, res: Response) {
    return ok(res, await prisma.studio.findMany({ include: { branch: true }, orderBy: { name: "asc" } }));
  },
  async get(req: Request, res: Response) {
    const data = await prisma.studio.findUnique({ where: { id: idOf(req) }, include: { branch: true } });
    if (!data) throw new AppError(404, "Studio tidak ditemukan");
    return ok(res, data);
  },
  async create(req: Request, res: Response) {
    if (!await prisma.branch.findFirst({ where: { id: req.body.branchId, isActive: true } })) {
      throw new AppError(404, "Cabang aktif tidak ditemukan");
    }
    return created(res, "Studio berhasil dibuat", await prisma.studio.create({ data: req.body, include: { branch: true } }));
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    const current = await prisma.studio.findUnique({ where: { id } });
    if (!current) throw new AppError(404, "Studio tidak ditemukan");
    if (req.body.branchId && !await prisma.branch.findFirst({ where: { id: req.body.branchId, isActive: true } })) {
      throw new AppError(404, "Cabang aktif tidak ditemukan");
    }
    if (req.body.maxCapacity) {
      const largestSlot = await prisma.scheduleSlot.aggregate({ where: { studioId: id }, _max: { capacity: true } });
      if ((largestSlot._max.capacity ?? 0) > req.body.maxCapacity) {
        throw new AppError(409, `Kapasitas tidak boleh lebih kecil dari slot yang sudah ada (${largestSlot._max.capacity})`);
      }
    }
    return updated(res, "Studio berhasil diperbarui", await prisma.studio.update({ where: { id }, data: req.body, include: { branch: true } }));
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
    return ok(res, await prisma.student.findMany({ include: studentInclude, orderBy: { name: "asc" } }));
  },
  async get(req: Request, res: Response) {
    const data = await prisma.student.findUnique({ where: { id: idOf(req) }, include: studentInclude });
    if (!data) throw new AppError(404, "Siswa tidak ditemukan");
    return ok(res, data);
  },
  async listStatusHistory(req: Request, res: Response) {
    const student = await prisma.student.findUnique({
      where: { id: idOf(req) },
      select: {
        statusHistory: {
          include: { actor: { select: { id: true, name: true } } },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        },
      },
    });
    if (!student) throw new AppError(404, "Siswa tidak ditemukan");
    return ok(res, student.statusHistory);
  },
  async create(req: Request, res: Response) {
    const { instrumentIds, ...data } = req.body;
    if (data.guardianId && !await prisma.guardian.findUnique({ where: { id: data.guardianId } })) throw new AppError(404, "Wali tidak ditemukan");
    if (!data.guardianId && !data.whatsapp) throw new AppError(400, "Siswa tanpa wali wajib memiliki nomor WhatsApp sendiri");
    const instruments = await prisma.instrument.count({ where: { id: { in: instrumentIds }, isActive: true } });
    if (instruments !== instrumentIds.length) throw new AppError(400, "Satu atau lebih instrumen siswa tidak valid atau tidak aktif");
    const result = await prisma.student.create({
      data: {
        ...data,
        instruments: { create: instrumentIds.map((instrumentId: string, index: number) => ({ instrumentId, isPrimary: index === 0 })) },
      },
      include: studentInclude,
    });
    return created(res, "Siswa berhasil dibuat", result);
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    const { instrumentIds, statusReason, ...data } = req.body;
    if (data.guardianId && !await prisma.guardian.findUnique({ where: { id: data.guardianId } })) throw new AppError(404, "Wali tidak ditemukan");
    if (instrumentIds) {
      const count = await prisma.instrument.count({ where: { id: { in: instrumentIds }, isActive: true } });
      if (count !== instrumentIds.length) throw new AppError(400, "Satu atau lebih instrumen siswa tidak valid atau tidak aktif");
    }
    const result = await prisma.$transaction(async (tx) => {
      // Keep status history and contact validation consistent across concurrent edits.
      const [current] = await tx.$queryRaw<Array<{
        status: StudentStatus;
        guardianId: string | null;
        whatsapp: string | null;
      }>>`
        SELECT "status", "id_wali" AS "guardianId", "no_whatsapp" AS "whatsapp"
        FROM "siswa" WHERE "id" = ${id}::uuid FOR UPDATE
      `;
      if (!current) throw new AppError(404, "Siswa tidak ditemukan");

      if (data.guardianId !== undefined || data.whatsapp !== undefined) {
        const guardianId = data.guardianId === undefined ? current.guardianId : data.guardianId;
        const whatsapp = data.whatsapp === undefined ? current.whatsapp : data.whatsapp;
        if (!guardianId && !whatsapp) {
          throw new AppError(400, "Siswa tanpa wali wajib memiliki nomor WhatsApp sendiri");
        }
      }

      if (instrumentIds) {
        await tx.studentInstrument.deleteMany({ where: { studentId: id } });
        await tx.studentInstrument.createMany({
          data: instrumentIds.map((instrumentId: string, index: number) => ({ studentId: id, instrumentId, isPrimary: index === 0 })),
        });
      }
      const student = await tx.student.update({ where: { id }, data, include: studentInclude });
      if (student.status !== current.status) {
        await tx.studentStatusHistory.create({
          data: {
            studentId: id,
            actorUserId: req.auth!.userId,
            previousStatus: current.status,
            newStatus: student.status,
            reason: statusReason,
          },
        });
      }
      return student;
    });
    return updated(res, "Siswa berhasil diperbarui", result);
  },
  async remove(req: Request, res: Response) {
    const id = idOf(req);
    if (!await prisma.student.findUnique({ where: { id } })) throw new AppError(404, "Siswa tidak ditemukan");
    if (await prisma.enrollment.count({ where: { studentId: id } })) throw new AppError(409, "Siswa memiliki riwayat pendaftaran; ubah status menjadi NONAKTIF");
    if (await prisma.studentStatusHistory.count({ where: { studentId: id } })) {
      throw new AppError(409, "Siswa memiliki riwayat status; ubah status menjadi NONAKTIF");
    }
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
    const { name, whatsapp, instrumentIds, studioIds } = req.body;
    const instruments = await prisma.instrument.count({ where: { id: { in: instrumentIds }, isActive: true } });
    if (instruments !== instrumentIds.length) throw new AppError(400, "Satu atau lebih instrumen tidak valid atau tidak aktif");
    const studios = await prisma.studio.count({ where: { id: { in: studioIds }, isActive: true } });
    if (studios !== studioIds.length) throw new AppError(400, "Satu atau lebih studio penempatan tidak valid atau tidak aktif");
    const initialPin = randomInt(0, 1_000_000).toString().padStart(6, "0");
    const passwordHash = await bcrypt.hash(initialPin, 12);
    const createTeacher = async (attempt = 0): Promise<Prisma.TeacherGetPayload<{ include: typeof teacherInclude }>> => {
      const teacherCode = `PGJ${randomInt(0, 10_000).toString().padStart(4, "0")}`;
      try {
        return await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: { name, passwordHash, role: UserRole.PENGAJAR },
          });
          return tx.teacher.create({
            data: {
              userId: user.id,
              teacherCode,
              whatsapp,
              instruments: { create: instrumentIds.map((instrumentId: string) => ({ instrumentId })) },
              studios: { create: studioIds.map((studioId: string) => ({ studioId })) },
            },
            include: teacherInclude,
          });
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" && attempt < 5) {
          return createTeacher(attempt + 1);
        }
        throw error;
      }
    };
    const data = await createTeacher();
    return created(res, "Pengajar berhasil dibuat. Simpan PIN awal karena hanya ditampilkan sekali.", { ...data, initialPin });
  },
  async update(req: Request, res: Response) {
    const id = idOf(req);
    const current = await prisma.teacher.findUnique({ where: { id } });
    if (!current) throw new AppError(404, "Pengajar tidak ditemukan");
    const { name, pin, whatsapp, isActive, instrumentIds, studioIds } = req.body;
    if (instrumentIds) {
      const count = await prisma.instrument.count({ where: { id: { in: instrumentIds }, isActive: true } });
      if (count !== instrumentIds.length) throw new AppError(400, "Satu atau lebih instrumen tidak valid atau tidak aktif");
    }
    if (studioIds) {
      const count = await prisma.studio.count({ where: { id: { in: studioIds }, isActive: true } });
      if (count !== studioIds.length) throw new AppError(400, "Satu atau lebih studio penempatan tidak valid atau tidak aktif");
    }
    const data = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: current.userId },
        data: { name, isActive, passwordHash: pin ? await bcrypt.hash(pin, 12) : undefined },
      });
      if (instrumentIds) {
        await tx.teacherInstrument.deleteMany({ where: { teacherId: id } });
        await tx.teacherInstrument.createMany({ data: instrumentIds.map((instrumentId: string) => ({ teacherId: id, instrumentId })) });
      }
      if (studioIds) {
        await tx.teacherStudio.deleteMany({ where: { teacherId: id } });
        await tx.teacherStudio.createMany({ data: studioIds.map((studioId: string) => ({ teacherId: id, studioId })) });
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
