import {
  EnrollmentStatus,
  EnrollmentType,
  LocationType,
  NotificationChannel,
  NotificationType,
  Prisma,
  RecipientType,
  ScheduleStatus,
} from "@prisma/client";
import { AppError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";

const activeEnrollmentStatuses = [EnrollmentStatus.TERDAFTAR, EnrollmentStatus.HADIR, EnrollmentStatus.TIDAK_HADIR];
const scheduleInclude = {
  teacher: { include: { user: { select: { id: true, name: true } } } },
  instrument: true,
  studio: true,
  createdBy: { select: { id: true, name: true } },
  _count: { select: { enrollments: { where: { status: { in: activeEnrollmentStatuses } } } } },
} satisfies Prisma.ScheduleSlotInclude;

type ScheduleInput = {
  startsAt: string | Date;
  endsAt: string | Date;
  teacherId: string;
  instrumentId: string;
  locationType: LocationType;
  studioId?: string | null;
  visitAddress?: string | null;
  visitNotes?: string | null;
  capacity: number;
  createdById: string;
};

type DatabaseClient = typeof prisma | Prisma.TransactionClient;

async function assertScheduleIsValid(input: ScheduleInput, excludeId?: string, db: DatabaseClient = prisma): Promise<void> {
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (startsAt >= endsAt) throw new AppError(400, "Waktu selesai harus setelah waktu mulai");
  const durationMinutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
  if (![30, 60, 90, 120].includes(durationMinutes)) {
    throw new AppError(400, "Durasi les harus 30, 60, 90, atau 120 menit");
  }
  if (startsAt.getUTCMinutes() % 30 !== 0 || endsAt.getUTCMinutes() % 30 !== 0 || startsAt.getUTCSeconds() !== 0 || endsAt.getUTCSeconds() !== 0) {
    throw new AppError(400, "Waktu mulai dan selesai harus berada pada interval 30 menit");
  }

  const [teacher, instrument, creator] = await Promise.all([
    db.teacher.findUnique({ where: { id: input.teacherId }, include: { instruments: true, studios: true } }),
    db.instrument.findUnique({ where: { id: input.instrumentId } }),
    db.user.findUnique({ where: { id: input.createdById } }),
  ]);
  if (!teacher?.isActive) throw new AppError(404, "Pengajar aktif tidak ditemukan");
  if (!instrument) throw new AppError(404, "Instrumen tidak ditemukan");
  if (!creator?.isActive) throw new AppError(404, "Pembuat jadwal aktif tidak ditemukan");
  if (!teacher.instruments.some((item) => item.instrumentId === input.instrumentId)) {
    throw new AppError(400, "Instrumen tidak terdaftar pada pengajar tersebut");
  }
  if (input.locationType === LocationType.STUDIO) {
    if (!input.studioId || input.visitAddress || input.visitNotes) {
      throw new AppError(400, "Jadwal studio memerlukan studioId dan tidak menggunakan detail kunjungan");
    }
    const studio = await db.studio.findUnique({ where: { id: input.studioId } });
    if (!studio?.isActive) throw new AppError(404, "Studio aktif tidak ditemukan");
    if (!teacher.studios.some((item) => item.studioId === input.studioId)) {
      throw new AppError(400, "Pengajar tidak ditempatkan pada studio tersebut");
    }
    if (input.capacity > studio.maxCapacity) {
      throw new AppError(400, `Kapasitas jadwal tidak boleh melebihi kapasitas studio (${studio.maxCapacity})`);
    }
  } else if (input.studioId || !input.visitAddress?.trim()) {
    throw new AppError(400, "Jadwal visit memerlukan alamat kunjungan dan tidak menggunakan studioId");
  }

  const overlap = {
    id: excludeId ? { not: excludeId } : undefined,
    status: { in: [ScheduleStatus.DIBUKA, ScheduleStatus.DITUTUP] },
    startsAt: { lt: endsAt },
    endsAt: { gt: startsAt },
  } satisfies Prisma.ScheduleSlotWhereInput;
  const teacherConflict = await db.scheduleSlot.findFirst({ where: { ...overlap, teacherId: input.teacherId } });
  if (teacherConflict) throw new AppError(409, "Pengajar sudah memiliki jadwal pada waktu tersebut");
}

async function queueEnrollmentNotifications(
  tx: Prisma.TransactionClient,
  schedule: { id: string; startsAt: Date; teacher: { whatsapp: string } },
  student: { name: string; whatsapp: string | null; guardian: { whatsapp: string } | null },
  enrollmentId: string,
): Promise<void> {
  const targetPhone = student.guardian?.whatsapp ?? student.whatsapp;
  if (!targetPhone) throw new AppError(409, "Siswa tidak memiliki kontak WhatsApp");
  const recipient = student.guardian ? RecipientType.WALI : RecipientType.SISWA;
  const now = new Date();
  const reminderAt = new Date(schedule.startsAt.getTime() - 24 * 60 * 60 * 1000);
  const when = schedule.startsAt.toLocaleString("id-ID", { timeZone: "Asia/Makassar" });
  await tx.notification.createMany({
    data: [
      {
        scheduleId: schedule.id, enrollmentId, type: NotificationType.KONFIRMASI, recipient,
        targetPhone, channel: NotificationChannel.IN_APP,
        message: `${student.name} berhasil didaftarkan untuk sesi ${when}.`, scheduledAt: now,
      },
      {
        scheduleId: schedule.id, enrollmentId, type: NotificationType.KONFIRMASI, recipient: RecipientType.PENGAJAR,
        targetPhone: schedule.teacher.whatsapp, channel: NotificationChannel.IN_APP,
        message: `${student.name} telah terdaftar pada sesi ${when}.`, scheduledAt: now,
      },
      ...(reminderAt > now ? [{
        scheduleId: schedule.id, enrollmentId, type: NotificationType.PENGINGAT, recipient,
        targetPhone, channel: NotificationChannel.IN_APP,
        message: `Pengingat: sesi ${student.name} dimulai besok pada ${when}.`, scheduledAt: reminderAt,
      }, {
        scheduleId: schedule.id, enrollmentId, type: NotificationType.PENGINGAT, recipient: RecipientType.PENGAJAR,
        targetPhone: schedule.teacher.whatsapp, channel: NotificationChannel.IN_APP,
        message: `Pengingat mengajar ${student.name} besok pada ${when}.`, scheduledAt: reminderAt,
      }] : []),
    ],
  });
}

const halfHourBuckets = (startsAt: Date, endsAt: Date) => {
  const buckets: Array<{ startsAt: Date; endsAt: Date }> = [];
  for (let cursor = startsAt.getTime(); cursor < endsAt.getTime(); cursor += 30 * 60_000) {
    buckets.push({ startsAt: new Date(cursor), endsAt: new Date(Math.min(cursor + 30 * 60_000, endsAt.getTime())) });
  }
  return buckets;
};

async function assertCapacityAfterScheduleChange(input: ScheduleInput, scheduleId: string, enrolled: number): Promise<void> {
  if (enrolled === 0 || input.locationType !== LocationType.STUDIO || !input.studioId) return;
  const studio = await prisma.studio.findUnique({ where: { id: input.studioId } });
  if (!studio) throw new AppError(404, "Studio tidak ditemukan");
  for (const bucket of halfHourBuckets(new Date(input.startsAt), new Date(input.endsAt))) {
    const otherStudents = await prisma.enrollment.count({
      where: {
        status: { in: activeEnrollmentStatuses },
        schedule: {
          id: { not: scheduleId },
          studioId: input.studioId,
          locationType: LocationType.STUDIO,
          status: { in: [ScheduleStatus.DIBUKA, ScheduleStatus.DITUTUP] },
          startsAt: { lt: bucket.endsAt },
          endsAt: { gt: bucket.startsAt },
        },
      },
    });
    if (otherStudents + enrolled > studio.maxCapacity) {
      throw new AppError(409, "Perubahan jadwal membuat kapasitas studio terlampaui");
    }
  }
}

export const scheduleService = {
  async list(filters: { teacherId?: string; studioId?: string; from?: string; to?: string }) {
    const schedules = await prisma.scheduleSlot.findMany({
      where: {
        teacherId: filters.teacherId,
        studioId: filters.studioId,
        startsAt: filters.from || filters.to ? {
          gte: filters.from ? new Date(filters.from) : undefined,
          lte: filters.to ? new Date(filters.to) : undefined,
        } : undefined,
      },
      include: scheduleInclude,
      orderBy: { startsAt: "asc" },
    });
    return schedules.map((item) => ({ ...item, remainingCapacity: item.capacity - item._count.enrollments }));
  },

  async getById(id: string) {
    const schedule = await prisma.scheduleSlot.findUnique({
      where: { id },
      include: { ...scheduleInclude, enrollments: { include: { student: { include: { guardian: true } } } } },
    });
    if (!schedule) throw new AppError(404, "Jadwal tidak ditemukan");
    return { ...schedule, remainingCapacity: schedule.capacity - schedule._count.enrollments };
  },

  async create(input: ScheduleInput) {
    await assertScheduleIsValid(input);
    return prisma.scheduleSlot.create({
      data: {
        ...input,
        studioId: input.locationType === LocationType.STUDIO ? input.studioId : null,
        visitAddress: input.locationType === LocationType.VISIT ? input.visitAddress : null,
        visitNotes: input.locationType === LocationType.VISIT ? input.visitNotes : null,
        startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt),
      },
      include: scheduleInclude,
    });
  },

  async update(id: string, changes: Partial<ScheduleInput> & { status?: ScheduleStatus }) {
    const current = await prisma.scheduleSlot.findUnique({ where: { id } });
    if (!current) throw new AppError(404, "Jadwal tidak ditemukan");
    const merged: ScheduleInput = { ...current, ...changes };
    await assertScheduleIsValid(merged, id);
    const enrolled = await prisma.enrollment.count({ where: { scheduleId: id, status: { in: activeEnrollmentStatuses } } });
    if (merged.capacity < enrolled) {
      throw new AppError(409, `Kapasitas tidak boleh lebih kecil dari jumlah murid terdaftar (${enrolled})`);
    }
    await assertCapacityAfterScheduleChange(merged, id, enrolled);
    const updatedSchedule = await prisma.scheduleSlot.update({
      where: { id },
      data: {
        ...changes,
        startsAt: changes.startsAt ? new Date(changes.startsAt) : undefined,
        endsAt: changes.endsAt ? new Date(changes.endsAt) : undefined,
      },
      include: scheduleInclude,
    });
    const notificationFields: Array<keyof typeof changes> = [
      "startsAt", "endsAt", "teacherId", "instrumentId", "studioId", "locationType", "visitAddress", "visitNotes", "status",
    ];
    const shouldNotify = notificationFields.some((field) => {
      if (changes[field] === undefined) return false;
      if (field === "startsAt" || field === "endsAt") {
        return new Date(changes[field] as string | Date).getTime() !== (current[field] as Date).getTime();
      }
      return (changes[field] ?? null) !== (current[field] ?? null);
    });
    if (shouldNotify && enrolled > 0) {
      const registrations = await prisma.enrollment.findMany({
        where: { scheduleId: id, status: { in: activeEnrollmentStatuses } },
        include: { student: { include: { guardian: true } } },
      });
      const teacher = await prisma.teacher.findUnique({ where: { id: updatedSchedule.teacherId } });
      const type = changes.status === ScheduleStatus.DIBATALKAN
        ? NotificationType.PEMBATALAN
        : NotificationType.PERUBAHAN_JADWAL;
      const when = updatedSchedule.startsAt.toLocaleString("id-ID", { timeZone: "Asia/Makassar" });
      const message = type === NotificationType.PEMBATALAN
        ? `Sesi les pada ${when} telah dibatalkan.`
        : `Jadwal sesi les berubah menjadi ${when}.`;
      await prisma.notification.createMany({
        data: [
          ...registrations.map((registration) => ({
            scheduleId: id,
            enrollmentId: registration.id,
            type,
            recipient: registration.student.guardian ? RecipientType.WALI : RecipientType.SISWA,
            targetPhone: registration.student.guardian?.whatsapp ?? registration.student.whatsapp!,
            channel: NotificationChannel.IN_APP,
            message: `${message} Siswa: ${registration.student.name}.`,
            scheduledAt: new Date(),
          })),
          ...(teacher ? [{
            scheduleId: id,
            type,
            recipient: RecipientType.PENGAJAR,
            targetPhone: teacher.whatsapp,
            channel: NotificationChannel.IN_APP,
            message,
            scheduledAt: new Date(),
          }] : []),
        ],
      });

      if (changes.status === ScheduleStatus.DIBATALKAN) {
        await prisma.notification.deleteMany({
          where: { scheduleId: id, type: NotificationType.PENGINGAT, status: "TERJADWAL" },
        });
      } else if (changes.startsAt !== undefined || changes.teacherId !== undefined) {
        const now = new Date();
        const reminderAt = new Date(updatedSchedule.startsAt.getTime() - 24 * 60 * 60 * 1000);
        for (const registration of registrations) {
          await prisma.notification.updateMany({
            where: {
              scheduleId: id, enrollmentId: registration.id,
              type: NotificationType.PENGINGAT, recipient: RecipientType.WALI, status: "TERJADWAL",
            },
            data: {
              scheduledAt: reminderAt > now ? reminderAt : now,
              message: `Pengingat: sesi ${registration.student.name} dimulai besok pada ${when}.`,
            },
          });
          if (teacher) {
            await prisma.notification.updateMany({
              where: {
                scheduleId: id, enrollmentId: registration.id,
                type: NotificationType.PENGINGAT, recipient: RecipientType.PENGAJAR, status: "TERJADWAL",
              },
              data: {
                targetPhone: teacher.whatsapp,
                scheduledAt: reminderAt > now ? reminderAt : now,
                message: `Pengingat mengajar ${registration.student.name} besok pada ${when}.`,
              },
            });
          }
        }
      }
    }
    return updatedSchedule;
  },

  async remove(id: string) {
    const schedule = await prisma.scheduleSlot.findUnique({ where: { id } });
    if (!schedule) throw new AppError(404, "Jadwal tidak ditemukan");
    if (await prisma.enrollment.count({ where: { scheduleId: id } })) {
      throw new AppError(409, "Jadwal yang memiliki pendaftaran tidak boleh dihapus; ubah status menjadi DIBATALKAN");
    }
    await prisma.scheduleSlot.delete({ where: { id } });
  },

  async createWithEnrollment(input: Omit<ScheduleInput, "instrumentId"> & {
    studentId: string;
    instrumentId?: string;
    enrollmentType: EnrollmentType;
  }) {
    return prisma.$transaction(async (tx) => {
      const student = await tx.student.findUnique({
        where: { id: input.studentId },
        include: { guardian: true, instruments: { orderBy: { isPrimary: "desc" } } },
      });
      if (!student || ["NONAKTIF", "BERHENTI", "TIDAK_LANJUT"].includes(student.status)) {
        throw new AppError(404, "Siswa aktif tidak ditemukan");
      }
      const selectedInstrument = input.instrumentId
        ? student.instruments.find((item) => item.instrumentId === input.instrumentId)
        : student.instruments[0];
      if (!selectedInstrument) throw new AppError(409, "Siswa belum memiliki instrumen yang dapat dijadwalkan");

      const scheduleInput: ScheduleInput = { ...input, instrumentId: selectedInstrument.instrumentId };
      await assertScheduleIsValid(scheduleInput, undefined, tx);
      const startsAt = new Date(input.startsAt);
      const endsAt = new Date(input.endsAt);
      const studentConflict = await tx.enrollment.findFirst({
        where: {
          studentId: input.studentId,
          status: { in: activeEnrollmentStatuses },
          schedule: {
            status: { in: [ScheduleStatus.DIBUKA, ScheduleStatus.DITUTUP] },
            startsAt: { lt: endsAt }, endsAt: { gt: startsAt },
          },
        },
      });
      if (studentConflict) throw new AppError(409, "Siswa sudah memiliki jadwal pada waktu tersebut");

      if (input.locationType === LocationType.STUDIO && input.studioId) {
        const studio = await tx.studio.findUnique({ where: { id: input.studioId } });
        if (!studio) throw new AppError(404, "Studio tidak ditemukan");
        for (const bucket of halfHourBuckets(startsAt, endsAt)) {
          const occupied = await tx.enrollment.count({
            where: {
              status: { in: activeEnrollmentStatuses },
              schedule: {
                studioId: input.studioId, locationType: LocationType.STUDIO,
                status: { in: [ScheduleStatus.DIBUKA, ScheduleStatus.DITUTUP] },
                startsAt: { lt: bucket.endsAt }, endsAt: { gt: bucket.startsAt },
              },
            },
          });
          if (occupied >= studio.maxCapacity) throw new AppError(409, "Kapasitas studio penuh pada waktu tersebut");
        }
      }

      const schedule = await tx.scheduleSlot.create({
        data: {
          startsAt, endsAt,
          teacherId: input.teacherId,
          instrumentId: selectedInstrument.instrumentId,
          locationType: input.locationType,
          studioId: input.locationType === LocationType.STUDIO ? input.studioId : null,
          visitAddress: input.locationType === LocationType.VISIT ? input.visitAddress : null,
          visitNotes: input.locationType === LocationType.VISIT ? input.visitNotes : null,
          capacity: input.capacity,
          createdById: input.createdById,
        },
        include: scheduleInclude,
      });
      const enrollment = await tx.enrollment.create({
        data: { scheduleId: schedule.id, studentId: input.studentId, type: input.enrollmentType },
      });
      await queueEnrollmentNotifications(tx, schedule, student, enrollment.id);
      return { schedule, enrollment, derivedInstrumentId: selectedInstrument.instrumentId };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  },

  async enroll(scheduleId: string, studentId: string, type: EnrollmentType) {
    try {
      return await prisma.$transaction(async (tx) => {
        const schedule = await tx.scheduleSlot.findUnique({ where: { id: scheduleId }, include: { teacher: true } });
        if (!schedule) throw new AppError(404, "Jadwal tidak ditemukan");
        if (schedule.status !== ScheduleStatus.DIBUKA) throw new AppError(409, "Pendaftaran hanya dapat dilakukan pada jadwal yang dibuka");
        const student = await tx.student.findUnique({ where: { id: studentId }, include: { guardian: true } });
        if (!student || student.status !== "AKTIF") throw new AppError(404, "Murid aktif tidak ditemukan");
        const studentContact = student.guardian?.whatsapp ?? student.whatsapp;
        if (!studentContact) throw new AppError(409, "Siswa tidak memiliki kontak WhatsApp");
        if (!await tx.studentInstrument.findUnique({
          where: { studentId_instrumentId: { studentId, instrumentId: schedule.instrumentId } },
        })) throw new AppError(409, "Instrumen jadwal tidak terdaftar pada siswa");
        const studentConflict = await tx.enrollment.findFirst({
          where: {
            studentId,
            status: { in: activeEnrollmentStatuses },
            schedule: {
              id: { not: scheduleId },
              status: { in: [ScheduleStatus.DIBUKA, ScheduleStatus.DITUTUP] },
              startsAt: { lt: schedule.endsAt },
              endsAt: { gt: schedule.startsAt },
            },
          },
        });
        if (studentConflict) throw new AppError(409, "Siswa sudah memiliki jadwal pada waktu tersebut");
        const enrolled = await tx.enrollment.count({ where: { scheduleId, status: { in: activeEnrollmentStatuses } } });
        if (enrolled >= schedule.capacity) throw new AppError(409, "Kuota kelas sudah penuh");
        if (schedule.locationType === LocationType.STUDIO && schedule.studioId) {
          const studio = await tx.studio.findUnique({ where: { id: schedule.studioId } });
          if (!studio?.isActive) throw new AppError(409, "Studio tidak aktif");
          for (const bucket of halfHourBuckets(schedule.startsAt, schedule.endsAt)) {
            const occupied = await tx.enrollment.count({
              where: {
                status: { in: activeEnrollmentStatuses },
                schedule: {
                  studioId: schedule.studioId,
                  locationType: LocationType.STUDIO,
                  status: { in: [ScheduleStatus.DIBUKA, ScheduleStatus.DITUTUP] },
                  startsAt: { lt: bucket.endsAt },
                  endsAt: { gt: bucket.startsAt },
                },
              },
            });
            if (occupied >= studio.maxCapacity) {
              const slot = bucket.startsAt.toLocaleTimeString("id-ID", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit" });
              throw new AppError(409, `Kapasitas studio penuh pada interval ${slot}`);
            }
          }
        }
        const enrollment = await tx.enrollment.create({
          data: { scheduleId, studentId, type },
          include: { student: { include: { guardian: true } }, schedule: true },
        });
        await queueEnrollmentNotifications(tx, schedule, student, enrollment.id);
        return enrollment;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
        throw new AppError(409, "Pendaftaran bersamaan terdeteksi, silakan coba kembali");
      }
      throw error;
    }
  },
};
