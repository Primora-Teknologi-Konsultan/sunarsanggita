import { UserRole } from "@prisma/client";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { signAccessToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";

const teacherToken = signAccessToken({ sub: "user-teacher-1", role: UserRole.PENGAJAR, teacherId: "teacher-1" });
const adminToken = signAccessToken({ sub: "user-admin-1", role: UserRole.ADMIN });

const validScheduleId = "11111111-1111-4111-8111-111111111111";
const validEnrollmentId = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: { where?: { id?: string } }) => {
    if (args?.where?.id === "user-teacher-1") {
      return { id: "user-teacher-1", role: UserRole.PENGAJAR, isActive: true, teacher: { id: "teacher-1", isActive: true } };
    }
    if (args?.where?.id === "user-admin-1") {
      return { id: "user-admin-1", role: UserRole.ADMIN, isActive: true, teacher: null };
    }
    return null;
  }) as never);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Schedule & history privacy for teachers (#18, #19)", () => {
  it("omits teacherCode and whatsapp from schedule list projections", async () => {
    const findManySpy = vi.spyOn(prisma.scheduleSlot, "findMany").mockResolvedValue([
      {
        id: validScheduleId,
        teacherId: "teacher-1",
        capacity: 2,
        _count: { enrollments: 1 },
        teacher: { id: "teacher-1", userId: "user-teacher-1", isActive: true, user: { id: "user-teacher-1", name: "Guru A" } },
      } as never,
    ]);

    const res = await request(app)
      .get("/api/schedules")
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    const callArgs = findManySpy.mock.calls[0]?.[0] as { include?: { teacher?: { select?: Record<string, unknown> } } };
    expect(callArgs.include?.teacher?.select).toBeDefined();
    expect(callArgs.include?.teacher?.select).not.toHaveProperty("teacherCode");
    expect(callArgs.include?.teacher?.select).not.toHaveProperty("whatsapp");
    expect(res.body.data[0].teacher.teacherCode).toBeUndefined();
    expect(res.body.data[0].teacher.whatsapp).toBeUndefined();
  });

  it("omits student PII and guardian details when PENGAJAR views schedule detail, while ADMIN retains them", async () => {
    const findUniqueSpy = vi.spyOn(prisma.scheduleSlot, "findUnique").mockResolvedValue({
      id: validScheduleId,
      teacherId: "teacher-1",
      locationType: "STUDIO",
      capacity: 2,
      _count: { enrollments: 1 },
      enrollments: [
        {
          id: validEnrollmentId,
          student: { id: "student-1", name: "Budi", nickname: "Budi", status: "AKTIF", address: "Jl. Rahasia 1" },
        },
      ],
    } as never);

    const teacherRes = await request(app)
      .get(`/api/schedules/${validScheduleId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(teacherRes.status).toBe(200);
    const teacherQuery = findUniqueSpy.mock.calls[0]?.[0] as {
      include?: { enrollments?: { where?: unknown; include?: { student?: { select?: Record<string, unknown>; include?: unknown } } } };
    };
    expect(teacherQuery.include?.enrollments?.where).toEqual({ confirmationStatus: { not: "DIBATALKAN" } });
    const studentSelect = teacherQuery.include?.enrollments?.include?.student?.select;
    expect(studentSelect).toEqual({ id: true, name: true, nickname: true, status: true, address: true });
    expect(teacherQuery.include?.enrollments?.include?.student?.include).toBeUndefined();
    expect(teacherRes.body.data.enrollments[0].student.address).toBeUndefined();

    await request(app)
      .get(`/api/schedules/${validScheduleId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    const adminQuery = findUniqueSpy.mock.calls[1]?.[0] as {
      include?: { enrollments?: { include?: { student?: { include?: { guardian?: boolean } } } } };
    };
    expect(adminQuery.include?.enrollments?.include?.student?.include?.guardian).toBe(true);
  });

  it("strips other teacher teacherCode and whatsapp from legacy schedule audit logs (#18)", async () => {
    vi.spyOn(prisma.scheduleSlot, "findUnique").mockResolvedValue({
      teacherId: "teacher-1",
      auditLogs: [
        {
          id: "log-1",
          action: "DIUBAH",
          oldData: {
            teacherId: "teacher-2",
            teacher: { id: "teacher-2", teacherCode: "PGJ99", whatsapp: "6281111111111", user: { id: "u2", name: "Guru B" } },
          },
          newData: {
            teacherId: "teacher-1",
            teacher: { id: "teacher-1", teacherCode: "PGJ01", whatsapp: "6282222222222", user: { id: "u1", name: "Guru A" } },
          },
          actor: { id: "admin-1", name: "Admin", role: UserRole.ADMIN },
        },
      ],
    } as never);

    const res = await request(app)
      .get(`/api/schedules/${validScheduleId}/history`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    const log = res.body.data[0];
    expect(log.oldData.teacherId).toBe("teacher-2");
    expect(log.oldData.teacher).toBeUndefined();
    expect(log.newData.teacherId).toBe("teacher-1");
    expect(log.newData.teacher).toBeUndefined();
  });

  it("omits student PII and guardian details when PENGAJAR views enrollment detail", async () => {
    const findUniqueSpy = vi.spyOn(prisma.enrollment, "findUnique").mockResolvedValue({
      id: validEnrollmentId,
      schedule: { id: validScheduleId, teacherId: "teacher-1" },
      student: { id: "student-1", name: "Budi", nickname: "Budi", status: "AKTIF" },
    } as never);

    const res = await request(app)
      .get(`/api/enrollments/${validEnrollmentId}`)
      .set("Authorization", `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    const queryArgs = findUniqueSpy.mock.calls[0]?.[0] as {
      include?: { student?: { select?: Record<string, unknown>; include?: unknown } };
    };
    expect(queryArgs.include?.student?.select).toEqual({ id: true, name: true, nickname: true, status: true });
    expect(queryArgs.include?.student?.include).toBeUndefined();
  });
});
