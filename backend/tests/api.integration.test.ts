import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

let adminToken = "";
let teacherToken = "";

beforeAll(async () => {
  const admin = await request(app).post("/api/auth/login").send({
    username: "admin",
    password: "DemoPassword123!",
  });
  const teacher = await request(app).post("/api/auth/login").send({
    teacherCode: "PGJ-DEMO",
    pin: "123456",
  });
  expect(admin.status).toBe(200);
  expect(teacher.status).toBe(200);
  adminToken = admin.body.data.accessToken;
  teacherToken = teacher.body.data.accessToken;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("API authentication and authorization", () => {
  it("keeps health endpoint public", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
  });

  it("rejects protected endpoint without a token", async () => {
    const response = await request(app).get("/api/instruments");
    expect(response.status).toBe(401);
  });

  it("rejects an invalid password", async () => {
    const response = await request(app).post("/api/auth/login").send({
      username: "admin",
      password: "password-salah",
    });
    expect(response.status).toBe(401);
  });

  it("allows admin to read master data", async () => {
    const response = await request(app).get("/api/instruments").set("Authorization", `Bearer ${adminToken}`);
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it("prevents teachers from reading private master data", async () => {
    for (const endpoint of ["/api/guardians", "/api/students", "/api/teachers"]) {
      const response = await request(app).get(endpoint).set("Authorization", `Bearer ${teacherToken}`);
      expect(response.status).toBe(403);
    }
  });

  it("maps malformed JSON and invalid calendar dates to client errors", async () => {
    const malformed = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"username":');
    expect(malformed.status).toBe(400);

    const invalidDate = await request(app)
      .get("/api/capacity/studios?date=2035-13-01&startTime=09:00")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidDate.status).toBe(400);
  });

  it("prevents teacher from creating master data", async () => {
    const response = await request(app)
      .post("/api/instruments")
      .set("Authorization", `Bearer ${teacherToken}`)
      .send({ name: "Tidak Boleh Dibuat" });
    expect(response.status).toBe(403);
  });

  it("returns the authenticated profile without password hash", async () => {
    const response = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${adminToken}`);
    expect(response.status).toBe(200);
    expect(response.body.data.username).toBe("admin");
    expect(response.body.data.passwordHash).toBeUndefined();
  });
});

describe("Scheduling business rules", () => {
  it("generates concrete weekly sessions from one recurring schedule form", async () => {
    const teacher = await prisma.teacher.findFirstOrThrow({
      where: { isActive: true }, include: { instruments: true, studios: true },
    });
    const student = await prisma.student.findFirstOrThrow({
      where: { status: "AKTIF" }, include: { instruments: { orderBy: { isPrimary: "desc" } } },
    });
    const response = await request(app)
      .post("/api/schedules/recurring-with-enrollment")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        studentId: student.id,
        teacherId: teacher.id,
        firstDate: "2036-07-07",
        untilDate: "2036-07-21",
        startTime: "14:00",
        durationMinutes: 60,
        locationType: "STUDIO",
        studioId: teacher.studios[0].studioId,
        capacity: 1,
        enrollmentType: "REGULER",
      });
    expect(response.status).toBe(201);
    expect(response.body.data.generatedSessions).toBe(3);
    const templateId = response.body.data.template.id as string;
    const sessions = await prisma.scheduleSlot.findMany({ where: { recurringScheduleId: templateId } });
    expect(sessions).toHaveLength(3);
    expect(sessions.every((item) => item.kind === "REGULER")).toBe(true);
    const replacementResponse = await request(app)
      .post(`/api/schedules/${sessions[0].id}/replacement`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        startsAt: "2036-07-08T14:00:00+08:00",
        endsAt: "2036-07-08T15:00:00+08:00",
        reason: "Siswa berhalangan hadir pada jadwal semula",
      });
    expect(replacementResponse.status).toBe(201);
    expect(replacementResponse.body.data.replacement.kind).toBe("PENGGANTI");
    expect(replacementResponse.body.data.replacement.originalScheduleId).toBe(sessions[0].id);
    const original = await prisma.scheduleSlot.findUniqueOrThrow({ where: { id: sessions[0].id } });
    expect(original.status).toBe("DIBATALKAN");
    const history = await request(app)
      .get(`/api/schedules/${sessions[0].id}/history`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(history.status).toBe(200);
    expect(history.body.data[0].action).toBe("PENGGANTI_DIBUAT");
    expect(history.body.data[0].reason).toBe("Siswa berhalangan hadir pada jadwal semula");
    await prisma.scheduleSlot.deleteMany({ where: { recurringScheduleId: templateId } });
    await prisma.recurringSchedule.delete({ where: { id: templateId } });
  });

  it("creates a schedule and enrollment from one form using the student's primary instrument", async () => {
    const teacher = await prisma.teacher.findFirstOrThrow({
      where: { isActive: true }, include: { instruments: true, studios: true },
    });
    const student = await prisma.student.findFirstOrThrow({
      where: { status: "AKTIF" }, include: { instruments: { orderBy: { isPrimary: "desc" } } },
    });
    const studioId = teacher.studios[0].studioId;
    const response = await request(app)
      .post("/api/schedules/with-enrollment")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        studentId: student.id,
        teacherId: teacher.id,
        startsAt: "2035-06-17T09:00:00+08:00",
        endsAt: "2035-06-17T09:30:00+08:00",
        locationType: "STUDIO",
        studioId,
        capacity: 1,
      });
    expect(response.status).toBe(201);
    expect(response.body.data.derivedInstrumentId).toBe(student.instruments[0].instrumentId);
    expect(response.body.data.enrollment.studentId).toBe(student.id);
    const scheduleId = response.body.data.schedule.id as string;
    await prisma.notification.deleteMany({ where: { scheduleId } });
    await prisma.enrollment.deleteMany({ where: { scheduleId } });
    await prisma.scheduleSlot.delete({ where: { id: scheduleId } });
  });

  it("allows visit schedules without consuming studio capacity", async () => {
    const teacher = await prisma.teacher.findFirstOrThrow({ where: { isActive: true }, include: { instruments: true } });
    const response = await request(app)
      .post("/api/schedules")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        startsAt: "2035-06-16T09:00:00+08:00",
        endsAt: "2035-06-16T09:30:00+08:00",
        teacherId: teacher.id,
        instrumentId: teacher.instruments[0].instrumentId,
        locationType: "VISIT",
        studioId: null,
        visitAddress: "Jl. Mawar Nomor 12, Denpasar",
        capacity: 3,
      });
    expect(response.status).toBe(201);
    expect(response.body.data.studioId).toBeNull();
    expect(response.body.data.locationType).toBe("VISIT");
    await prisma.scheduleSlot.delete({ where: { id: response.body.data.id } });
  });

  it("enforces conflicts, quota, cancellation, and notification flow", async () => {
    const teacher = await prisma.teacher.findFirstOrThrow({
      where: { isActive: true },
      include: { instruments: true },
    });
    const instrumentId = teacher.instruments[0].instrumentId;
    const students = await prisma.student.findMany({ where: { status: "AKTIF" }, take: 7 });
    expect(students).toHaveLength(7);
    const branch = await prisma.branch.findFirstOrThrow({ where: { isActive: true } });

    const studioResponse = await request(app)
      .post("/api/studios")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ branchId: branch.id, name: `Studio Test ${Date.now()}`, address: "Alamat studio integration test", maxCapacity: 6 });
    expect(studioResponse.status).toBe(201);
    const studioId = studioResponse.body.data.id as string;
    await prisma.teacherStudio.create({ data: { teacherId: teacher.id, studioId } });

    const secondTeacherResponse = await request(app)
      .post("/api/teachers")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: `Pengajar Kapasitas ${Date.now()}`,
        whatsapp: "6281399999999",
        instrumentIds: [instrumentId],
        studioIds: [studioId],
      });
    expect(secondTeacherResponse.status).toBe(201);
    expect(secondTeacherResponse.body.data.initialPin).toMatch(/^\d{6}$/);
    const newTeacherLogin = await request(app).post("/api/auth/login").send({
      teacherCode: secondTeacherResponse.body.data.teacherCode,
      pin: secondTeacherResponse.body.data.initialPin,
    });
    expect(newTeacherLogin.status).toBe(200);
    const secondTeacherId = secondTeacherResponse.body.data.id as string;
    const secondTeacherUserId = secondTeacherResponse.body.data.user.id as string;

    let scheduleId = "";
    let overlappingScheduleId = "";
    const enrollmentIds: string[] = [];
    try {
      const scheduleResponse = await request(app)
        .post("/api/schedules")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          startsAt: "2035-06-15T09:00:00+08:00",
          endsAt: "2035-06-15T10:00:00+08:00",
          teacherId: teacher.id,
          instrumentId,
          locationType: "STUDIO",
          studioId,
          capacity: 6,
        });
      expect(scheduleResponse.status).toBe(201);
      scheduleId = scheduleResponse.body.data.id;

      const conflict = await request(app)
        .post("/api/schedules")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          startsAt: "2035-06-15T09:30:00+08:00",
          endsAt: "2035-06-15T10:30:00+08:00",
          teacherId: teacher.id,
          instrumentId,
          locationType: "STUDIO",
          studioId,
          capacity: 6,
        });
      expect(conflict.status).toBe(409);

      const allowedOverlap = await request(app)
        .post("/api/schedules")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          startsAt: "2035-06-15T09:30:00+08:00",
          endsAt: "2035-06-15T10:30:00+08:00",
          teacherId: secondTeacherId,
          instrumentId,
          locationType: "STUDIO",
          studioId,
          capacity: 6,
        });
      expect(allowedOverlap.status).toBe(201);
      overlappingScheduleId = allowedOverlap.body.data.id;

      for (const student of students.slice(0, 6)) {
        const enrollment = await request(app)
          .post(`/api/schedules/${scheduleId}/enrollments`)
          .set("Authorization", `Bearer ${adminToken}`)
          .send({ studentId: student.id, type: "REGULER" });
        expect(enrollment.status).toBe(201);
        enrollmentIds.push(enrollment.body.data.id);
      }

      const seventh = await request(app)
        .post(`/api/schedules/${scheduleId}/enrollments`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ studentId: students[6].id, type: "REGULER" });
      expect(seventh.status).toBe(409);
      expect(seventh.body.message).toBe("Kuota kelas sudah penuh");

      const fullSchedule = await request(app)
        .get(`/api/schedules/${scheduleId}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(fullSchedule.body.data.remainingCapacity).toBe(0);

      const aggregateFull = await request(app)
        .post(`/api/schedules/${overlappingScheduleId}/enrollments`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ studentId: students[6].id, type: "REGULER" });
      expect(aggregateFull.status).toBe(409);
      expect(aggregateFull.body.message).toContain("Kapasitas studio penuh");

      const attendance = await request(app)
        .patch(`/api/enrollments/${enrollmentIds[1]}/attendance`)
        .set("Authorization", `Bearer ${teacherToken}`)
        .send({ attendanceStatus: "HADIR" });
      expect(attendance.status).toBe(200);
      expect(attendance.body.data.attendanceStatus).toBe("HADIR");

      const pendingReminders = { where: { enrollmentId: enrollmentIds[0], type: "PENGINGAT" as const, status: "TERJADWAL" as const } };
      expect(await prisma.notification.count(pendingReminders)).toBeGreaterThan(0);

      const cancellation = await request(app)
        .patch(`/api/enrollments/${enrollmentIds[0]}/confirmation`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ confirmationStatus: "DIBATALKAN" });
      expect(cancellation.status).toBe(200);
      // Pengingat yang belum terkirim tidak boleh sampai ke wali/pengajar setelah pembatalan.
      expect(await prisma.notification.count(pendingReminders)).toBe(0);

      const forbiddenReactivation = await request(app)
        .patch(`/api/enrollments/${enrollmentIds[0]}/confirmation`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ confirmationStatus: "DIKONFIRMASI" });
      expect(forbiddenReactivation.status).toBe(409);

      const reenrollment = await request(app)
        .post(`/api/schedules/${scheduleId}/enrollments`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ studentId: students[0].id, type: "REGULER" });
      expect(reenrollment.status).toBe(201);
      expect(reenrollment.body.data.id).toBe(enrollmentIds[0]);
      expect(reenrollment.body.data.confirmationStatus).toBe("MENUNGGU");

      const cancelReenrollment = await request(app)
        .patch(`/api/enrollments/${enrollmentIds[0]}/confirmation`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ confirmationStatus: "DIBATALKAN" });
      expect(cancelReenrollment.status).toBe(200);

      const replacement = await request(app)
        .post(`/api/schedules/${overlappingScheduleId}/enrollments`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ studentId: students[6].id, type: "REGULER" });
      expect(replacement.status).toBe(201);
      enrollmentIds.push(replacement.body.data.id);

      const capacity = await request(app)
        .get("/api/capacity/studios?date=2035-06-15&startTime=09:30")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(capacity.status).toBe(200);
      const studioCapacity = capacity.body.data.studios.find((item: { studioId: string }) => item.studioId === studioId);
      expect(studioCapacity.used).toBe(6);
      expect(studioCapacity.remaining).toBe(0);

      const queued = await prisma.notification.count({ where: { scheduleId: { in: [scheduleId, overlappingScheduleId] } } });
      expect(queued).toBeGreaterThanOrEqual(30);

      const waliNotifications = await prisma.notification.count({
        where: { scheduleId: { in: [scheduleId, overlappingScheduleId] }, recipient: "WALI" },
      });
      const teacherNotifications = await prisma.notification.count({
        where: { scheduleId: { in: [scheduleId, overlappingScheduleId] }, recipient: "PENGAJAR" },
      });
      expect(waliNotifications).toBeGreaterThan(0);
      expect(teacherNotifications).toBeGreaterThan(0);

      const changesBeforeNoop = await prisma.notification.count({
        where: { scheduleId: overlappingScheduleId, type: "PERUBAHAN_JADWAL" },
      });
      const auditsBeforeNoop = await prisma.scheduleAuditLog.count({ where: { scheduleId: overlappingScheduleId } });
      const noopSchedule = await request(app)
        .patch(`/api/schedules/${overlappingScheduleId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ startsAt: "2035-06-15T09:30:00+08:00", endsAt: "2035-06-15T10:30:00+08:00" });
      expect(noopSchedule.status).toBe(200);
      expect(await prisma.notification.count({
        where: { scheduleId: overlappingScheduleId, type: "PERUBAHAN_JADWAL" },
      })).toBe(changesBeforeNoop);
      expect(await prisma.scheduleAuditLog.count({ where: { scheduleId: overlappingScheduleId } })).toBe(auditsBeforeNoop);

      const changedSchedule = await request(app)
        .patch(`/api/schedules/${overlappingScheduleId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          startsAt: "2035-06-15T10:00:00+08:00",
          endsAt: "2035-06-15T11:00:00+08:00",
          reason: "Menyesuaikan ketersediaan siswa",
        });
      expect(changedSchedule.status).toBe(200);

      const auditHistory = await request(app)
        .get(`/api/schedules/${overlappingScheduleId}/history`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(auditHistory.status).toBe(200);
      expect(auditHistory.body.data[0].action).toBe("DIUBAH");
      expect(auditHistory.body.data[0].reason).toBe("Menyesuaikan ketersediaan siswa");
      expect(auditHistory.body.data[0].actor.name).toBeDefined();

      const changeRecipients = await prisma.notification.findMany({
        where: { scheduleId: overlappingScheduleId, type: "PERUBAHAN_JADWAL" },
        select: { recipient: true },
      });
      expect(changeRecipients.map((item) => item.recipient)).toContain("WALI");
      expect(changeRecipients.map((item) => item.recipient)).toContain("PENGAJAR");

      const adjustedReminders = await prisma.notification.findMany({
        where: { scheduleId: overlappingScheduleId, type: "PENGINGAT", status: "TERJADWAL" },
        select: { scheduledAt: true, message: true, reminderOffsetHours: true },
      });
      expect(adjustedReminders.length).toBeGreaterThan(0);
      expect(new Set(adjustedReminders.map((item) => item.reminderOffsetHours))).toEqual(new Set([24, 12, 6, 4, 2]));
      expect(adjustedReminders.every((item) => item.reminderOffsetHours !== null &&
        item.scheduledAt.getTime() === new Date("2035-06-15T10:00:00+08:00").getTime()
          - item.reminderOffsetHours * 60 * 60 * 1000)).toBe(true);

      const reminder = await prisma.notification.findFirstOrThrow({
        where: { scheduleId: overlappingScheduleId, type: "PENGINGAT", status: "TERJADWAL" },
      });
      const duplicateReminder = {
        scheduleId: reminder.scheduleId,
        enrollmentId: reminder.enrollmentId,
        type: reminder.type,
        recipient: reminder.recipient,
        targetPhone: reminder.targetPhone,
        channel: reminder.channel,
        message: reminder.message,
        scheduledAt: reminder.scheduledAt,
        reminderOffsetHours: reminder.reminderOffsetHours,
      };
      const skippedDuplicate = await prisma.notification.createMany({
        data: [duplicateReminder], skipDuplicates: true,
      });
      expect(skippedDuplicate.count).toBe(0);
      await expect(prisma.notification.create({ data: duplicateReminder }))
        .rejects.toMatchObject({ code: "P2002" });
      expect(await prisma.notification.count({
        where: { scheduleId: overlappingScheduleId, type: "PENGINGAT", status: "TERJADWAL" },
      })).toBe(adjustedReminders.length);

      const reminderList = await request(app)
        .get("/api/notifications?type=PENGINGAT&recipient=PENGAJAR")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(reminderList.status).toBe(200);
      expect(reminderList.body.meta.summary).toBeDefined();
      expect(reminderList.body.data.every((item: { type: string; recipient: string }) =>
        item.type === "PENGINGAT" && item.recipient === "PENGAJAR")).toBe(true);

      const claimTarget = await prisma.notification.create({
        data: {
          scheduleId: overlappingScheduleId,
          type: "KONFIRMASI",
          recipient: "PENGAJAR",
          targetPhone: "6281200000000",
          channel: "IN_APP",
          message: "Uji claim atomik",
          scheduledAt: new Date(Date.now() - 60_000),
        },
      });
      const mockResults = await Promise.all([1, 2].map(() => request(app)
        .post("/api/notifications/process-mock")
        .set("Authorization", `Bearer ${adminToken}`)));
      expect(mockResults.every((item) => item.status === 200)).toBe(true);
      const claimed = await prisma.notification.findUniqueOrThrow({ where: { id: claimTarget.id } });
      expect(claimed.status).toBe("TERKIRIM");
      expect(claimed.attemptCount).toBe(1);
    } finally {
      const scheduleIds = [scheduleId, overlappingScheduleId].filter(Boolean);
      if (scheduleIds.length) {
        await prisma.notification.deleteMany({ where: { scheduleId: { in: scheduleIds } } });
        await prisma.enrollment.deleteMany({ where: { scheduleId: { in: scheduleIds } } });
        await prisma.scheduleSlot.deleteMany({ where: { id: { in: scheduleIds } } });
      }
      await prisma.teacherInstrument.deleteMany({ where: { teacherId: secondTeacherId } });
      await prisma.teacher.deleteMany({ where: { id: secondTeacherId } });
      await prisma.user.deleteMany({ where: { id: secondTeacherUserId } });
      await prisma.studio.deleteMany({ where: { id: studioId } });
    }
  });
});


describe("single student transfer", () => {
  it("moves only one enrollment, refreshes its reminders and rolls back when the destination is full", async () => {
    const teacher = await prisma.teacher.findFirstOrThrow({ where: { isActive: true }, include: { studios: true } });
    const student = await prisma.student.findFirstOrThrow({ where: { status: "AKTIF" }, include: { instruments: true } });
    const admin = await prisma.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    const ids: string[] = [];
    const fixtureStudents: string[] = [];
    try {
      const companion = await prisma.student.create({ data: { name: "Transfer fixture companion", whatsapp: "6281200000081", status: "AKTIF" } });
      fixtureStudents.push(companion.id);
      const occupant = await prisma.student.create({ data: { name: "Transfer fixture occupant", whatsapp: "6281200000082", status: "AKTIF" } });
      fixtureStudents.push(occupant.id);
      const makeSession = async (capacity: number) => {
        const session = await prisma.scheduleSlot.create({ data: {
          startsAt: new Date("2041-03-04T09:00:00+08:00"), endsAt: new Date("2041-03-04T10:00:00+08:00"),
          teacherId: teacher.id, instrumentId: student.instruments[0].instrumentId,
          createdById: admin.id, locationType: "STUDIO", studioId: teacher.studios[0].studioId, capacity,
        } });
        ids.push(session.id);
        return session;
      };
      // Destination deliberately overlaps: releasing the source must happen inside the transfer transaction.
      const source = await makeSession(2);
      const target = await makeSession(1);
      const full = await makeSession(1);
      const companionEnrollment = await prisma.enrollment.create({ data: { scheduleId: source.id, studentId: companion.id, type: "REGULER" } });
      await prisma.enrollment.create({ data: { scheduleId: full.id, studentId: occupant.id, type: "REGULER" } });
      const registration = await prisma.enrollment.create({ data: {
        scheduleId: source.id, studentId: student.id, type: "REGULER",
      } });
      const reminder = await prisma.notification.create({ data: {
        scheduleId: source.id, enrollmentId: registration.id, type: "PENGINGAT",
        recipient: "PENGAJAR", targetPhone: teacher.whatsapp, channel: "IN_APP",
        message: "Pengingat sesi asal", scheduledAt: new Date("2041-03-03T09:00:00+08:00"),
      } });
      const teacherDenied = await request(app).post(`/api/enrollments/${registration.id}/transfer`)
        .set("Authorization", `Bearer ${teacherToken}`).send({ targetScheduleId: target.id, reason: "Tes" });
      expect(teacherDenied.status).toBe(403);
      const response = await request(app).post(`/api/enrollments/${registration.id}/transfer`)
        .set("Authorization", `Bearer ${adminToken}`).send({ targetScheduleId: target.id, reason: "Pindah satu siswa" });
      expect(response.status).toBe(200);
      const destinationId = response.body.data.enrollment.id as string;
      expect((await prisma.enrollment.findUniqueOrThrow({ where: { id: registration.id } })).confirmationStatus).toBe("DIBATALKAN");
      expect(await prisma.notification.findUnique({ where: { id: reminder.id } })).toBeNull();
      expect(await prisma.notification.count({ where: { enrollmentId: destinationId, type: "PENGINGAT" } })).toBeGreaterThan(0);
      expect((await prisma.scheduleSlot.findUniqueOrThrow({ where: { id: source.id } })).status).toBe("DIBUKA");
      expect(await prisma.scheduleAuditLog.count({ where: { scheduleId: { in: [source.id, target.id] }, reason: "Pindah satu siswa" } })).toBe(2);
      expect((await prisma.enrollment.findUniqueOrThrow({ where: { id: companionEnrollment.id } })).confirmationStatus).toBe("MENUNGGU");
      const pendingBefore = await prisma.notification.count({ where: { enrollmentId: destinationId } });
      const rejected = await request(app).post(`/api/enrollments/${destinationId}/transfer`)
        .set("Authorization", `Bearer ${adminToken}`).send({ targetScheduleId: full.id, reason: "Harus gagal" });
      expect(rejected.status).toBe(409);
      expect((await prisma.enrollment.findUniqueOrThrow({ where: { id: destinationId } })).confirmationStatus).toBe("MENUNGGU");
      expect(await prisma.notification.count({ where: { enrollmentId: destinationId } })).toBe(pendingBefore);
      const normal = await request(app).get("/api/capacity/studios?date=2041-03-04&startTime=09:00")
        .set("Authorization", `Bearer ${adminToken}`);
      const excluding = await request(app).get(`/api/capacity/studios?date=2041-03-04&startTime=09:00&excludeScheduleId=${target.id}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(excluding.status).toBe(200);
      const used = (r: typeof normal) => r.body.data.studios.find((item: { studioId: string }) => item.studioId === target.studioId).used;
      expect(used(normal) - used(excluding)).toBe(1);
    } finally {
      await prisma.notification.deleteMany({ where: { scheduleId: { in: ids } } });
      await prisma.scheduleSlot.deleteMany({ where: { id: { in: ids } } });
      await prisma.student.deleteMany({ where: { id: { in: fixtureStudents } } });
    }
  });
});
