import {
  AttendanceStatus,
  ConfirmationStatus,
  EnrollmentType,
  LocationType,
  NotificationType,
  Prisma,
  RecipientType,
  ScheduleAuditAction,
  ScheduleKind,
  ScheduleStatus,
  UserRole,
} from "@prisma/client";
import { env } from "../config/env.js";
import { AppError } from "../errors/app-error.js";
import { prisma } from "../lib/prisma.js";

const activeEnrollmentFilter = { not: ConfirmationStatus.DIBATALKAN } as const;
const scheduledStatuses: ScheduleStatus[] = [ScheduleStatus.DIBUKA, ScheduleStatus.DITUTUP];
const scheduleInclude = {
  teacher: { select: { id: true, userId: true, isActive: true, user: { select: { id: true, name: true } } } },
  instrument: true,
  studio: true,
  createdBy: { select: { id: true, name: true } },
  _count: { select: { enrollments: { where: { confirmationStatus: activeEnrollmentFilter } } } },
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

async function assertStudentsAvailable(
  tx: Prisma.TransactionClient,
  studentIds: string[],
  time: Pick<ScheduleInput, "startsAt" | "endsAt">,
  excludedScheduleId?: string,
) {
  if (studentIds.length === 0) return;

  const conflict = await tx.enrollment.findFirst({
    where: {
      studentId: { in: studentIds },
      confirmationStatus: activeEnrollmentFilter,
      schedule: {
        ...(excludedScheduleId ? { id: { not: excludedScheduleId } } : {}),
        status: { in: scheduledStatuses },
        startsAt: { lt: new Date(time.endsAt) },
        endsAt: { gt: new Date(time.startsAt) },
      },
    },
    select: { id: true },
  });
  if (conflict) throw new AppError(409, "Siswa sudah memiliki jadwal pada waktu tersebut");
}

const SERIALIZABLE_RETRIES = 3;

async function withSerializableRetry<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 1; attempt <= SERIALIZABLE_RETRIES; attempt += 1) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      const retryable = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
      if (!retryable || attempt === SERIALIZABLE_RETRIES) throw error;
    }
  }
  throw new Error("Transaksi serializable gagal dijalankan");
}

const auditSnapshot = (value: unknown): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

const scheduleAuditSnapshot = (slot: {
  id: string;
  startsAt: Date | string;
  endsAt: Date | string;
  teacherId: string;
  instrumentId: string;
  locationType: LocationType;
  studioId: string | null;
  visitAddress: string | null;
  visitNotes: string | null;
  capacity: number;
  status: ScheduleStatus;
  kind: ScheduleKind;
  recurringScheduleId: string | null;
  originalScheduleId: string | null;
  createdById: string;
}): Prisma.InputJsonValue =>
  auditSnapshot({
    id: slot.id,
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    teacherId: slot.teacherId,
    instrumentId: slot.instrumentId,
    locationType: slot.locationType,
    studioId: slot.studioId,
    visitAddress: slot.visitAddress,
    visitNotes: slot.visitNotes,
    capacity: slot.capacity,
    status: slot.status,
    kind: slot.kind,
    recurringScheduleId: slot.recurringScheduleId,
    originalScheduleId: slot.originalScheduleId,
    createdById: slot.createdById,
  });

const sanitizeAuditJson = (value: Prisma.JsonValue | null, role?: UserRole): Prisma.JsonValue | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const record = { ...(value as Record<string, Prisma.JsonValue>) };
  if (role === UserRole.PENGAJAR) {
    const allowedScheduleFields = [
      "id", "startsAt", "endsAt", "teacherId", "instrumentId", "locationType",
      "studioId", "visitAddress", "visitNotes", "capacity", "status", "kind",
      "recurringScheduleId", "originalScheduleId", "createdById", "operation",
      "enrollmentId", "scheduleId", "studentId",
    ];
    return Object.fromEntries(
      Object.entries(record).filter(([key]) => allowedScheduleFields.includes(key)),
    );
  }
  if (record.teacher && typeof record.teacher === "object" && !Array.isArray(record.teacher)) {
    const teacher = { ...(record.teacher as Record<string, Prisma.JsonValue>) };
    delete teacher.teacherCode;
    delete teacher.whatsapp;
    record.teacher = teacher;
  }
  return record;
};

type RecurringScheduleInput = {
  studentId: string;
  instrumentId?: string;
  teacherId: string;
  firstDate: string;
  untilDate: string;
  startTime: string;
  durationMinutes: number;
  locationType: LocationType;
  studioId?: string | null;
  visitAddress?: string | null;
  visitNotes?: string | null;
  capacity: number;
  enrollmentType: EnrollmentType;
  createdById: string;
};

const assertCalendarDate = (value: string): void => {
  const [year, month, day] = value.split("-").map(Number);
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (candidate.getUTCFullYear() !== year || candidate.getUTCMonth() !== month - 1 || candidate.getUTCDate() !== day) {
    throw new AppError(400, `Tanggal tidak valid: ${value}`);
  }
};

async function assertScheduleIsValid(
  input: ScheduleInput,
  excludeId?: string,
  db: DatabaseClient = prisma,
  previousDurationMinutes?: number,
): Promise<void> {
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (startsAt >= endsAt) throw new AppError(400, "Waktu selesai harus setelah waktu mulai");
  const durationMinutes = (endsAt.getTime() - startsAt.getTime()) / 60_000;
  if (durationMinutes !== previousDurationMinutes && !env.lessonDurationsMinutes.includes(durationMinutes)) {
    throw new AppError(400, `Durasi les yang diizinkan (menit): ${env.lessonDurationsMinutes.join(", ")}`);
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
  tx: DatabaseClient,
  schedule: { id: string; startsAt: Date; teacher: { whatsapp: string } },
  student: { name: string; whatsapp: string | null; guardian: { whatsapp: string } | null },
  enrollmentId: string,
): Promise<void> {
  const targetPhone = student.guardian?.whatsapp ?? student.whatsapp;
  if (!targetPhone) throw new AppError(409, "Siswa tidak memiliki kontak WhatsApp");
  const recipient = student.guardian ? RecipientType.WALI : RecipientType.SISWA;
  const now = new Date();
  const when = schedule.startsAt.toLocaleString("id-ID", { timeZone: "Asia/Makassar" });
  await tx.notification.createMany({
    data: [
      {
        scheduleId: schedule.id, enrollmentId, type: NotificationType.KONFIRMASI, recipient,
        targetPhone, channel: env.notificationChannel,
        message: `${student.name} berhasil didaftarkan untuk sesi ${when}.`, scheduledAt: now,
      },
      {
        scheduleId: schedule.id, enrollmentId, type: NotificationType.KONFIRMASI, recipient: RecipientType.PENGAJAR,
        targetPhone: schedule.teacher.whatsapp, channel: env.notificationChannel,
        message: `${student.name} telah terdaftar pada sesi ${when}.`, scheduledAt: now,
      },
    ],
  });
  await queueReminderNotifications(tx, schedule, student, enrollmentId);
}

async function queueReminderNotifications(
  db: DatabaseClient,
  schedule: { id: string; startsAt: Date; teacher: { whatsapp: string } },
  student: { name: string; whatsapp: string | null; guardian: { whatsapp: string } | null },
  enrollmentId: string,
): Promise<void> {
  const targetPhone = student.guardian?.whatsapp ?? student.whatsapp;
  if (!targetPhone) throw new AppError(409, "Siswa tidak memiliki kontak WhatsApp");
  const recipient = student.guardian ? RecipientType.WALI : RecipientType.SISWA;
  const now = new Date();
  const when = schedule.startsAt.toLocaleString("id-ID", { timeZone: "Asia/Makassar" });
  const data = env.reminderOffsetsHours.flatMap((offset) => {
    const scheduledAt = new Date(schedule.startsAt.getTime() - offset * 60 * 60 * 1000);
    if (scheduledAt <= now) return [];
    return [{
      scheduleId: schedule.id, enrollmentId, type: NotificationType.PENGINGAT, recipient,
      targetPhone, channel: env.notificationChannel,
      message: `Pengingat: sesi ${student.name} dimulai ${offset} jam lagi pada ${when}.`,
      scheduledAt, reminderOffsetHours: offset,
    }, {
      scheduleId: schedule.id, enrollmentId, type: NotificationType.PENGINGAT, recipient: RecipientType.PENGAJAR,
      targetPhone: schedule.teacher.whatsapp, channel: env.notificationChannel,
      message: `Pengingat mengajar ${student.name} ${offset} jam lagi pada ${when}.`,
      scheduledAt, reminderOffsetHours: offset,
    }];
  });
  if (data.length) await db.notification.createMany({ data, skipDuplicates: true });
}

const halfHourBuckets = (startsAt: Date, endsAt: Date) => {
  const buckets: Array<{ startsAt: Date; endsAt: Date }> = [];
  for (let cursor = startsAt.getTime(); cursor < endsAt.getTime(); cursor += 30 * 60_000) {
    buckets.push({ startsAt: new Date(cursor), endsAt: new Date(Math.min(cursor + 30 * 60_000, endsAt.getTime())) });
  }
  return buckets;
};

async function assertCapacityAfterScheduleChange(
  input: ScheduleInput,
  scheduleId: string,
  enrolled: number,
  db: DatabaseClient = prisma,
): Promise<void> {
  if (enrolled === 0 || input.locationType !== LocationType.STUDIO || !input.studioId) return;
  const studio = await db.studio.findUnique({ where: { id: input.studioId } });
  if (!studio) throw new AppError(404, "Studio tidak ditemukan");
  for (const bucket of halfHourBuckets(new Date(input.startsAt), new Date(input.endsAt))) {
    const otherStudents = await db.enrollment.count({
      where: {
        confirmationStatus: activeEnrollmentFilter,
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

async function enrollInTransaction(tx: Prisma.TransactionClient, scheduleId: string, studentId: string, type: EnrollmentType) {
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
  const existingEnrollment = await tx.enrollment.findUnique({
    where: { scheduleId_studentId: { scheduleId, studentId } },
  });
  if (existingEnrollment && existingEnrollment.confirmationStatus !== ConfirmationStatus.DIBATALKAN) {
    throw new AppError(409, "Siswa sudah terdaftar pada jadwal ini");
  }
  await assertStudentsAvailable(tx, [studentId], schedule, scheduleId);
  const enrolled = await tx.enrollment.count({ where: { scheduleId, confirmationStatus: activeEnrollmentFilter } });
  if (enrolled >= schedule.capacity) throw new AppError(409, "Kuota kelas sudah penuh");
  if (schedule.locationType === LocationType.STUDIO && schedule.studioId) {
    const studio = await tx.studio.findUnique({ where: { id: schedule.studioId } });
    if (!studio?.isActive) throw new AppError(409, "Studio tidak aktif");
    for (const bucket of halfHourBuckets(schedule.startsAt, schedule.endsAt)) {
      const occupied = await tx.enrollment.count({
        where: {
          confirmationStatus: activeEnrollmentFilter,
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
  const enrollment = existingEnrollment
    ? await tx.enrollment.update({
      where: { id: existingEnrollment.id },
      data: {
        type,
        confirmationStatus: ConfirmationStatus.MENUNGGU,
        attendanceStatus: AttendanceStatus.BELUM_DICATAT,
      },
      include: { student: { include: { guardian: true } }, schedule: true },
    })
    : await tx.enrollment.create({
      data: { scheduleId, studentId, type },
      include: { student: { include: { guardian: true } }, schedule: true },
    });
  if (existingEnrollment) {
    await tx.notification.deleteMany({
      where: {
        enrollmentId: existingEnrollment.id,
        type: NotificationType.PENGINGAT,
        status: "TERJADWAL",
      },
    });
  }
  await queueEnrollmentNotifications(tx, schedule, student, enrollment.id);
      return enrollment;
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

  async listRecurring() {
    return prisma.recurringSchedule.findMany({
      include: {
        student: true,
        teacher: { include: { user: { select: { id: true, name: true } } } },
        instrument: true,
        studio: true,
        sessions: { orderBy: { startsAt: "asc" } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });
  },

  async createRecurringWithEnrollment(input: RecurringScheduleInput) {
    assertCalendarDate(input.firstDate);
    assertCalendarDate(input.untilDate);
    const firstDay = new Date(`${input.firstDate}T12:00:00+08:00`);
    const lastDay = new Date(`${input.untilDate}T12:00:00+08:00`);
    if (firstDay > lastDay) throw new AppError(400, "Tanggal selesai pola harus setelah tanggal mulai");
    if (lastDay.getTime() - firstDay.getTime() > 366 * 24 * 60 * 60 * 1000) {
      throw new AppError(400, "Periode jadwal reguler maksimal 1 tahun");
    }
    const student = await prisma.student.findUnique({
      where: { id: input.studentId }, include: { instruments: { orderBy: { isPrimary: "desc" } } },
    });
    if (!student || ["NONAKTIF", "BERHENTI", "TIDAK_LANJUT"].includes(student.status)) {
      throw new AppError(404, "Siswa aktif tidak ditemukan");
    }
    const instrumentId = input.instrumentId ?? student.instruments[0]?.instrumentId;
    if (!instrumentId || !student.instruments.some((item) => item.instrumentId === instrumentId)) {
      throw new AppError(409, "Instrumen pola tidak terdaftar pada siswa");
    }

    const recurring = await prisma.recurringSchedule.create({
      data: {
        studentId: input.studentId,
        teacherId: input.teacherId,
        instrumentId,
        dayOfWeek: firstDay.getUTCDay(),
        startTime: input.startTime,
        durationMinutes: input.durationMinutes,
        startDate: new Date(`${input.firstDate}T00:00:00+08:00`),
        endDate: new Date(`${input.untilDate}T00:00:00+08:00`),
        locationType: input.locationType,
        studioId: input.locationType === LocationType.STUDIO ? input.studioId : null,
        visitAddress: input.locationType === LocationType.VISIT ? input.visitAddress : null,
        visitNotes: input.locationType === LocationType.VISIT ? input.visitNotes : null,
        capacity: input.capacity,
        enrollmentType: input.enrollmentType,
        isActive: false,
        createdById: input.createdById,
      },
    });
    const createdSessionIds: string[] = [];
    try {
      for (let cursor = firstDay.getTime(); cursor <= lastDay.getTime(); cursor += 7 * 24 * 60 * 60 * 1000) {
        const date = new Date(cursor).toISOString().slice(0, 10);
        const startsAt = new Date(`${date}T${input.startTime}:00+08:00`);
        const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);
        const result = await this.createWithEnrollment({
          studentId: input.studentId,
          instrumentId,
          enrollmentType: input.enrollmentType,
          startsAt,
          endsAt,
          teacherId: input.teacherId,
          locationType: input.locationType,
          studioId: input.studioId,
          visitAddress: input.visitAddress,
          visitNotes: input.visitNotes,
          capacity: input.capacity,
          createdById: input.createdById,
        });
        createdSessionIds.push(result.schedule.id);
        await prisma.scheduleSlot.update({
          where: { id: result.schedule.id },
          data: {
            recurringScheduleId: recurring.id,
            kind: input.enrollmentType === EnrollmentType.TRIAL ? ScheduleKind.TRIAL : ScheduleKind.REGULER,
          },
        });
      }
      const template = await prisma.recurringSchedule.update({ where: { id: recurring.id }, data: { isActive: true } });
      return { template, generatedSessions: createdSessionIds.length, sessionIds: createdSessionIds };
    } catch (error) {
      if (createdSessionIds.length) await prisma.scheduleSlot.deleteMany({ where: { id: { in: createdSessionIds } } });
      await prisma.recurringSchedule.delete({ where: { id: recurring.id } });
      throw error;
    }
  },

  async getById(id: string, role?: UserRole) {
    const isTeacher = role === UserRole.PENGAJAR;
    const enrollmentsInclude = isTeacher
      ? {
          where: { confirmationStatus: activeEnrollmentFilter },
          include: { student: { select: { id: true, name: true, nickname: true, status: true, address: true } } },
        }
      : { include: { student: { include: { guardian: true } } } };
    const schedule = await prisma.scheduleSlot.findUnique({
      where: { id },
      include: { ...scheduleInclude, enrollments: enrollmentsInclude },
    });
    if (!schedule) throw new AppError(404, "Jadwal tidak ditemukan");
    const enrollments = isTeacher && schedule.locationType !== LocationType.VISIT
      ? schedule.enrollments.map((enrollment) => {
          const { address: _omitted, ...safeStudent } = enrollment.student as {
            id: string;
            name: string;
            nickname: string | null;
            status: string;
            address?: string | null;
          };
          return { ...enrollment, student: safeStudent };
        })
      : schedule.enrollments;
    return { ...schedule, enrollments, remainingCapacity: schedule.capacity - schedule._count.enrollments };
  },

  async history(id: string, role?: UserRole) {
    const schedule = await prisma.scheduleSlot.findUnique({
      where: { id },
      select: {
        teacherId: true,
        auditLogs: {
          include: { actor: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    if (!schedule) throw new AppError(404, "Jadwal tidak ditemukan");
    return {
      ...schedule,
      auditLogs: schedule.auditLogs.map((log) => ({
        ...log,
        oldData: sanitizeAuditJson(log.oldData, role),
        newData: sanitizeAuditJson(log.newData, role),
      })),
    };
  },

  async create(input: ScheduleInput) {
    return withSerializableRetry(async (tx) => {
      await assertScheduleIsValid(input, undefined, tx);
      return tx.scheduleSlot.create({
        data: {
          ...input,
          studioId: input.locationType === LocationType.STUDIO ? input.studioId : null,
          visitAddress: input.locationType === LocationType.VISIT ? input.visitAddress : null,
          visitNotes: input.locationType === LocationType.VISIT ? input.visitNotes : null,
          startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt),
        },
        include: scheduleInclude,
      });
    });
  },

  async createReplacement(
    originalId: string,
    changes: Partial<Pick<ScheduleInput, "teacherId" | "locationType" | "studioId" | "visitAddress" | "visitNotes">> & {
      startsAt: string | Date;
      endsAt: string | Date;
      reason: string;
    },
    createdById: string,
  ) {
    const current = await prisma.scheduleSlot.findUnique({ where: { id: originalId } });
    if (!current) throw new AppError(404, "Sesi asal tidak ditemukan");
    if (current.status === ScheduleStatus.DIBATALKAN) throw new AppError(409, "Sesi yang sudah dibatalkan tidak dapat dibuatkan pengganti lagi");
    const replacementInput: ScheduleInput = {
      startsAt: changes.startsAt,
      endsAt: changes.endsAt,
      teacherId: changes.teacherId ?? current.teacherId,
      instrumentId: current.instrumentId,
      locationType: changes.locationType ?? current.locationType,
      studioId: changes.studioId !== undefined ? changes.studioId : current.studioId,
      visitAddress: changes.visitAddress !== undefined ? changes.visitAddress : current.visitAddress,
      visitNotes: changes.visitNotes !== undefined ? changes.visitNotes : current.visitNotes,
      capacity: current.capacity,
      createdById,
    };
    await assertScheduleIsValid(replacementInput, originalId);
    const registrations = await prisma.enrollment.findMany({
      where: { scheduleId: originalId, confirmationStatus: activeEnrollmentFilter },
    });
    await assertCapacityAfterScheduleChange(replacementInput, originalId, registrations.length);

    return withSerializableRetry(async (tx) => {
      const lockedCurrent = await tx.scheduleSlot.findUnique({ where: { id: originalId } });
      if (!lockedCurrent) throw new AppError(404, "Sesi asal tidak ditemukan");
      if (lockedCurrent.status === ScheduleStatus.DIBATALKAN) {
        throw new AppError(409, "Sesi yang sudah dibatalkan tidak dapat dibuatkan pengganti lagi");
      }
      await assertScheduleIsValid(replacementInput, originalId, tx);
      const lockedRegistrations = await tx.enrollment.findMany({
        where: { scheduleId: originalId, confirmationStatus: activeEnrollmentFilter },
      });
      await assertStudentsAvailable(tx, lockedRegistrations.map(({ studentId }) => studentId), replacementInput, originalId);
      await assertCapacityAfterScheduleChange(replacementInput, originalId, lockedRegistrations.length, tx);
      const replacement = await tx.scheduleSlot.create({
        data: {
          ...replacementInput,
          startsAt: new Date(replacementInput.startsAt),
          endsAt: new Date(replacementInput.endsAt),
          studioId: replacementInput.locationType === LocationType.STUDIO ? replacementInput.studioId : null,
          visitAddress: replacementInput.locationType === LocationType.VISIT ? replacementInput.visitAddress : null,
          visitNotes: replacementInput.locationType === LocationType.VISIT ? replacementInput.visitNotes : null,
          kind: ScheduleKind.PENGGANTI,
          recurringScheduleId: lockedCurrent.recurringScheduleId,
          originalScheduleId: originalId,
        },
        include: scheduleInclude,
      });
      const replacementTeacher = await tx.teacher.findUniqueOrThrow({
        where: { id: replacement.teacherId }, select: { whatsapp: true },
      });
      for (const registration of lockedRegistrations) {
        const student = await tx.student.findUnique({
          where: { id: registration.studentId }, include: { guardian: true },
        });
        if (!student) throw new AppError(404, "Siswa pada sesi asal tidak ditemukan");
        const enrollment = await tx.enrollment.create({
          data: {
            scheduleId: replacement.id,
            studentId: registration.studentId,
            type: registration.type,
            confirmationStatus: registration.confirmationStatus,
          },
        });
        await queueEnrollmentNotifications(tx, { ...replacement, teacher: replacementTeacher }, student, enrollment.id);
        const targetPhone = student.guardian?.whatsapp ?? student.whatsapp;
        if (targetPhone) await tx.notification.create({
          data: {
            scheduleId: replacement.id,
            enrollmentId: enrollment.id,
            type: NotificationType.PERUBAHAN_JADWAL,
            recipient: student.guardian ? RecipientType.WALI : RecipientType.SISWA,
            targetPhone,
            channel: env.notificationChannel,
            message: `Sesi ${student.name} dipindahkan ke ${replacement.startsAt.toLocaleString("id-ID", { timeZone: "Asia/Makassar" })}.`,
            scheduledAt: new Date(),
          },
        });
      }
      await tx.notification.deleteMany({
        where: { scheduleId: originalId, type: NotificationType.PENGINGAT, status: "TERJADWAL" },
      });
      await tx.scheduleSlot.update({ where: { id: originalId }, data: { status: ScheduleStatus.DIBATALKAN } });
      await tx.scheduleAuditLog.create({
        data: {
          scheduleId: originalId,
          actorUserId: createdById,
          action: ScheduleAuditAction.PENGGANTI_DIBUAT,
          oldData: scheduleAuditSnapshot(lockedCurrent),
          newData: scheduleAuditSnapshot(replacement),
          reason: changes.reason,
        },
      });
      return { replacement, transferredEnrollments: lockedRegistrations.length };
    });
  },

  async update(id: string, changes: Partial<ScheduleInput> & { status?: ScheduleStatus; reason?: string }, actorUserId: string) {
    const { reason, ...scheduleChanges } = changes;
    return withSerializableRetry(async (tx) => {
      const current = await tx.scheduleSlot.findUnique({ where: { id } });
      if (!current) throw new AppError(404, "Jadwal tidak ditemukan");
      const changedFields = Object.entries(scheduleChanges).filter(([field, value]) => {
        const previous = current[field as keyof typeof current];
        if (value instanceof Date || previous instanceof Date || field === "startsAt" || field === "endsAt") {
          return new Date(value as string | Date).getTime() !== new Date(previous as Date).getTime();
        }
        return (value ?? null) !== (previous ?? null);
      });
      if (changedFields.length === 0) {
        const unchanged = await tx.scheduleSlot.findUniqueOrThrow({ where: { id }, include: scheduleInclude });
        return unchanged;
      }
      const actualChanges = Object.fromEntries(changedFields) as Partial<ScheduleInput> & { status?: ScheduleStatus };
      const merged: ScheduleInput = { ...current, ...actualChanges };
      const previousDurationMinutes = (current.endsAt.getTime() - current.startsAt.getTime()) / 60_000;
      await assertScheduleIsValid(merged, id, tx, previousDurationMinutes);
      const isScheduled = scheduledStatuses.includes(actualChanges.status ?? current.status);
      const isRescheduled = actualChanges.startsAt !== undefined || actualChanges.endsAt !== undefined;
      if (isScheduled && (isRescheduled || !scheduledStatuses.includes(current.status))) {
        const registrations = await tx.enrollment.findMany({
          where: { scheduleId: id, confirmationStatus: activeEnrollmentFilter },
          select: { studentId: true },
        });
        await assertStudentsAvailable(tx, registrations.map(({ studentId }) => studentId), merged, id);
      }
      if (actualChanges.instrumentId !== undefined) {
        const incompatible = await tx.enrollment.findFirst({
          where: {
            scheduleId: id,
            confirmationStatus: activeEnrollmentFilter,
            student: { instruments: { none: { instrumentId: merged.instrumentId } } },
          },
          select: { id: true },
        });
        if (incompatible) throw new AppError(409, "Instrumen baru tidak terdaftar pada seluruh siswa dalam sesi");
      }
      const enrolled = await tx.enrollment.count({ where: { scheduleId: id, confirmationStatus: activeEnrollmentFilter } });
      if (merged.capacity < enrolled) {
        throw new AppError(409, `Kapasitas tidak boleh lebih kecil dari jumlah murid terdaftar (${enrolled})`);
      }
      await assertCapacityAfterScheduleChange(merged, id, enrolled, tx);
      const updated = await tx.scheduleSlot.update({
        where: { id },
        data: {
          ...actualChanges,
          startsAt: actualChanges.startsAt ? new Date(actualChanges.startsAt) : undefined,
          endsAt: actualChanges.endsAt ? new Date(actualChanges.endsAt) : undefined,
        },
        include: scheduleInclude,
      });
      await tx.scheduleAuditLog.create({
        data: {
          scheduleId: id,
          actorUserId,
          action: actualChanges.status === ScheduleStatus.DIBATALKAN
            ? ScheduleAuditAction.DIBATALKAN
            : ScheduleAuditAction.DIUBAH,
          oldData: scheduleAuditSnapshot(current),
          newData: scheduleAuditSnapshot(updated),
          reason,
        },
      });
      const notificationFields: Array<keyof typeof actualChanges> = [
        "startsAt", "endsAt", "teacherId", "instrumentId", "studioId", "locationType", "visitAddress", "visitNotes", "status",
      ];
      const shouldNotify = notificationFields.some((field) => {
        if (actualChanges[field] === undefined) return false;
        if (field === "startsAt" || field === "endsAt") {
          return new Date(actualChanges[field] as string | Date).getTime() !== (current[field] as Date).getTime();
        }
        return (actualChanges[field] ?? null) !== (current[field] ?? null);
      });
      if (shouldNotify) {
        const registrations = await tx.enrollment.findMany({
          where: { scheduleId: id, confirmationStatus: activeEnrollmentFilter },
          include: { student: { include: { guardian: true } } },
        });
        const teacher = await tx.teacher.findUnique({ where: { id: updated.teacherId } });
        const oldTeacher = actualChanges.teacherId && actualChanges.teacherId !== current.teacherId
          ? await tx.teacher.findUnique({ where: { id: current.teacherId } }) : null;
        if (oldTeacher) {
          await tx.notification.deleteMany({ where: {
            scheduleId: id, recipient: RecipientType.PENGAJAR, targetPhone: oldTeacher.whatsapp, status: "TERJADWAL",
          } });
        }
        const type = actualChanges.status === ScheduleStatus.DIBATALKAN
          ? NotificationType.PEMBATALAN
          : NotificationType.PERUBAHAN_JADWAL;
        const when = updated.startsAt.toLocaleString("id-ID", { timeZone: "Asia/Makassar" });
        const message = type === NotificationType.PEMBATALAN
          ? `Sesi les pada ${when} telah dibatalkan.`
          : `Jadwal sesi les berubah menjadi ${when}.`;
        await tx.notification.createMany({
          data: [
            ...(oldTeacher ? [{
              scheduleId: id, type: NotificationType.PERUBAHAN_JADWAL,
              recipient: RecipientType.PENGAJAR, targetPhone: oldTeacher.whatsapp,
              channel: env.notificationChannel,
              message: `Penugasan Anda untuk sesi pada ${current.startsAt.toLocaleString("id-ID", { timeZone: "Asia/Makassar" })} WITA telah dialihkan ke pengajar lain.`,
              scheduledAt: new Date(),
            }] : []),
            ...registrations.flatMap(({ id: enrollmentId, student }) => {
              const targetPhone = student.guardian?.whatsapp ?? student.whatsapp;
              if (!targetPhone) return [];
              return [{
                scheduleId: id,
                enrollmentId,
                type,
                recipient: student.guardian ? RecipientType.WALI : RecipientType.SISWA,
                targetPhone,
                channel: env.notificationChannel,
                message: `${message} Siswa: ${student.name}.`,
                scheduledAt: new Date(),
              }];
            }),
            ...(teacher ? [{
              scheduleId: id,
              type,
              recipient: RecipientType.PENGAJAR,
              targetPhone: teacher.whatsapp,
              channel: env.notificationChannel,
              message,
              scheduledAt: new Date(),
            }] : []),
          ],
        });

        await tx.notification.deleteMany({
          where: { scheduleId: id, type: NotificationType.PENGINGAT, status: "TERJADWAL" },
        });
        if (isScheduled) {
          for (const registration of registrations) {
            if (teacher) await queueReminderNotifications(tx, { ...updated, teacher }, registration.student, registration.id);
          }
        }
      }
      return updated;
    });
  },

  async remove(id: string) {
    await withSerializableRetry(async (tx) => {
      const schedule = await tx.scheduleSlot.findUnique({ where: { id } });
      if (!schedule) throw new AppError(404, "Jadwal tidak ditemukan");
      if (await tx.enrollment.count({ where: { scheduleId: id } })) {
        throw new AppError(409, "Jadwal yang memiliki pendaftaran tidak boleh dihapus; ubah status menjadi DIBATALKAN");
      }
      await tx.scheduleSlot.delete({ where: { id } });
    });
  },

  async createWithEnrollment(input: Omit<ScheduleInput, "instrumentId"> & {
    studentId: string;
    instrumentId?: string;
    enrollmentType: EnrollmentType;
  }) {
    return withSerializableRetry(async (tx) => {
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
      await assertStudentsAvailable(tx, [input.studentId], { startsAt, endsAt });

      if (input.locationType === LocationType.STUDIO && input.studioId) {
        const studio = await tx.studio.findUnique({ where: { id: input.studioId } });
        if (!studio) throw new AppError(404, "Studio tidak ditemukan");
        for (const bucket of halfHourBuckets(startsAt, endsAt)) {
          const occupied = await tx.enrollment.count({
            where: {
              confirmationStatus: activeEnrollmentFilter,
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
      const scheduleTeacher = await tx.teacher.findUniqueOrThrow({
        where: { id: schedule.teacherId }, select: { whatsapp: true },
      });
      await queueEnrollmentNotifications(tx, { ...schedule, teacher: scheduleTeacher }, student, enrollment.id);
      return { schedule, enrollment, derivedInstrumentId: selectedInstrument.instrumentId };
    });
  },

  async transferEnrollment(id: string, targetScheduleId: string, actorUserId: string, reason: string) {
    return withSerializableRetry(async (tx) => {
      const source = await tx.enrollment.findUnique({
        where: { id }, include: { schedule: { include: { teacher: true } }, student: { include: { guardian: true } } },
      });
      if (!source) throw new AppError(404, "Pendaftaran tidak ditemukan");
      if (source.scheduleId === targetScheduleId) throw new AppError(409, "Pilih sesi tujuan yang berbeda");
      if (source.confirmationStatus === ConfirmationStatus.DIBATALKAN ||
          source.attendanceStatus !== AttendanceStatus.BELUM_DICATAT ||
          !scheduledStatuses.includes(source.schedule.status)) {
        throw new AppError(409, "Hanya pendaftaran aktif yang belum dicatat kehadirannya dapat dipindahkan");
      }
      // Release only this student's place inside the same transaction as the destination validation.
      await tx.enrollment.update({ where: { id }, data: { confirmationStatus: ConfirmationStatus.DIBATALKAN } });
      await tx.notification.deleteMany({ where: { enrollmentId: id, status: "TERJADWAL" } });
      const enrollment = await enrollInTransaction(tx, targetScheduleId, source.studentId, source.type);
      const targetPhone = source.student.guardian?.whatsapp ?? source.student.whatsapp;
      const when = enrollment.schedule.startsAt.toLocaleString("id-ID", { timeZone: "Asia/Makassar" });
      await tx.notification.createMany({ data: [
        {
          scheduleId: source.scheduleId, enrollmentId: id, type: NotificationType.PERUBAHAN_JADWAL,
          recipient: RecipientType.PENGAJAR, targetPhone: source.schedule.teacher.whatsapp,
          channel: env.notificationChannel,
          message: `Siswa ${source.student.name} dipindahkan dari sesi ini ke sesi pada ${when} WITA.`,
          scheduledAt: new Date(),
        },
        ...(targetPhone ? [{
          scheduleId: targetScheduleId, enrollmentId: enrollment.id, type: NotificationType.PERUBAHAN_JADWAL,
          recipient: source.student.guardian ? RecipientType.WALI : RecipientType.SISWA,
          targetPhone, channel: env.notificationChannel,
          message: `Jadwal ${source.student.name} dipindahkan ke ${when} WITA.`, scheduledAt: new Date(),
        }] : []),
      ] });
      for (const scheduleId of [source.scheduleId, targetScheduleId]) {
        await tx.scheduleAuditLog.create({ data: {
          scheduleId, actorUserId, action: ScheduleAuditAction.DIUBAH, reason,
          oldData: auditSnapshot({ operation: "TRANSFER_ENROLLMENT", enrollmentId: id, scheduleId: source.scheduleId, studentId: source.studentId }),
          newData: auditSnapshot({ operation: "TRANSFER_ENROLLMENT", enrollmentId: enrollment.id, scheduleId: targetScheduleId, studentId: source.studentId }),
        } });
      }
      return { sourceEnrollmentId: id, sourceScheduleId: source.scheduleId, targetScheduleId, enrollment };
    });
  },

  async enroll(scheduleId: string, studentId: string, type: EnrollmentType) {
    return withSerializableRetry((tx) => enrollInTransaction(tx, scheduleId, studentId, type));
  },
};
