import { beforeEach, describe, expect, it, vi } from "vitest";

const { db, tx } = vi.hoisted(() => {
  const tx = {
    scheduleSlot: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    teacher: { findUnique: vi.fn() },
    instrument: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
    enrollment: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    scheduleAuditLog: { create: vi.fn() },
    notification: { createMany: vi.fn(), deleteMany: vi.fn() },
  };
  return { tx, db: { $transaction: vi.fn() } };
});

vi.mock("../src/lib/prisma.js", () => ({ prisma: db }));
vi.mock("../src/config/env.js", () => ({ env: {
  lessonDurationsMinutes: [30, 60, 90, 120],
  reminderOffsetsHours: [24, 12, 6, 4, 2],
  notificationChannel: "IN_APP",
} }));

import { scheduleService } from "../src/services/schedule.service.js";

const current = {
  id: "session", startsAt: new Date("2035-01-01T09:00:00+08:00"),
  endsAt: new Date("2035-01-01T10:00:00+08:00"), teacherId: "teacher",
  instrumentId: "piano", locationType: "VISIT" as const, studioId: null,
  visitAddress: "Alamat tes", visitNotes: null, capacity: 3,
  createdById: "admin", status: "DIBUKA" as const,
};

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (operation) => operation(tx));
  tx.scheduleSlot.findUnique.mockResolvedValue(current);
  tx.scheduleSlot.findUniqueOrThrow.mockResolvedValue(current);
  tx.scheduleSlot.findFirst.mockResolvedValue(null);
  tx.scheduleSlot.update.mockImplementation(async ({ data }) => ({ ...current,
    ...Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)),
  }));
  tx.teacher.findUnique.mockResolvedValue({ isActive: true, whatsapp: "628111111111",
    instruments: [{ instrumentId: "piano" }, { instrumentId: "guitar" }], studios: [],
  });
  tx.instrument.findUnique.mockResolvedValue({ id: "piano" });
  tx.user.findUnique.mockResolvedValue({ isActive: true });
  tx.enrollment.findFirst.mockResolvedValue(null);
  tx.enrollment.count.mockResolvedValue(1);
  tx.enrollment.findMany.mockResolvedValue([{ id: "enrollment", studentId: "student",
    student: { name: "Siswa tes", guardian: null, whatsapp: "628222222222" },
  }]);
  tx.notification.createMany.mockResolvedValue({ count: 2 });
  tx.notification.deleteMany.mockResolvedValue({ count: 10 });
});

describe("schedule edit notification transaction", () => {
  it("keeps schedule, audit and notification writes inside the transaction", async () => {
    let transactionOpen = false;
    db.$transaction.mockImplementation(async (operation) => {
      transactionOpen = true;
      try { return await operation(tx); } finally { transactionOpen = false; }
    });
    tx.notification.createMany.mockImplementation(async () => {
      expect(transactionOpen).toBe(true);
      return { count: 2 };
    });
    await scheduleService.update("session", { visitNotes: "Pintu samping" }, "admin");
    expect(tx.scheduleSlot.update).toHaveBeenCalledOnce();
    expect(tx.scheduleAuditLog.create).toHaveBeenCalledOnce();
    expect(tx.notification.createMany).toHaveBeenCalledTimes(2);
  });

  it("rejects the transaction when change notification creation fails", async () => {
    const failure = new Error("notification insert failed");
    tx.notification.createMany.mockRejectedValueOnce(failure);
    await expect(scheduleService.update("session", { visitNotes: "Pintu samping" }, "admin"))
      .rejects.toBe(failure);
    // The database rolls back only if the callback itself rejects.
    await expect(db.$transaction.mock.results[0].value).rejects.toBe(failure);
  });

  it("rejects the transaction when reminder refresh fails", async () => {
    tx.notification.createMany.mockResolvedValueOnce({ count: 2 })
      .mockRejectedValueOnce(new Error("reminder insert failed"));
    await expect(scheduleService.update("session", { visitAddress: "Alamat baru" }, "admin"))
      .rejects.toThrow("reminder insert failed");
  });

  it("does not write notifications or audit for an unchanged edit", async () => {
    await scheduleService.update("session", { startsAt: current.startsAt.toISOString() }, "admin");
    expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
    expect(tx.scheduleAuditLog.create).not.toHaveBeenCalled();
    expect(tx.notification.createMany).not.toHaveBeenCalled();
  });

  it("rejects instrument changes incompatible with an enrolled student", async () => {
    tx.enrollment.findFirst.mockResolvedValueOnce({ id: "incompatible" });
    await expect(scheduleService.update("session", { instrumentId: "guitar" }, "admin"))
      .rejects.toThrow("Instrumen baru tidak terdaftar");
    expect(tx.enrollment.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where:
      expect.objectContaining({ student: { instruments: { none: { instrumentId: "guitar" } } } }),
    }));
    expect(tx.scheduleSlot.update).not.toHaveBeenCalled();
  });

  it("refreshes pending reminders even when only the location changes", async () => {
    await scheduleService.update("session", { visitAddress: "Alamat baru" }, "admin");
    expect(tx.notification.deleteMany).toHaveBeenCalledWith({ where: {
      scheduleId: "session", type: "PENGINGAT", status: "TERJADWAL",
    } });
    const reminders = tx.notification.createMany.mock.calls[1][0].data;
    expect(reminders).toHaveLength(10);
    expect(reminders.every((row: { type: string }) => row.type === "PENGINGAT")).toBe(true);
  });

  it("clears pending reminders on cancellation without creating new reminders", async () => {
    await scheduleService.update("session", { status: "DIBATALKAN" }, "admin");
    expect(tx.notification.deleteMany).toHaveBeenCalledOnce();
    expect(tx.notification.createMany).toHaveBeenCalledOnce();
    expect(tx.notification.createMany.mock.calls[0][0].data[0].type).toBe("PEMBATALAN");
  });
});


describe("teacher reassignment", () => {
  it("notifies both teachers and removes pending messages addressed to the old teacher", async () => {
    tx.teacher.findUnique.mockImplementation(async ({ where }) => ({
      isActive: true, whatsapp: where.id === "teacher" ? "628111111111" : "628333333333",
      instruments: [{ instrumentId: "piano" }], studios: [],
    }));
    await scheduleService.update("session", { teacherId: "new-teacher" }, "admin");
    const messages = tx.notification.createMany.mock.calls[0][0].data;
    expect(messages).toEqual(expect.arrayContaining([
      expect.objectContaining({ recipient: "PENGAJAR", targetPhone: "628111111111", message: expect.stringContaining("dialihkan") }),
      expect.objectContaining({ recipient: "PENGAJAR", targetPhone: "628333333333" }),
    ]));
    expect(tx.notification.deleteMany).toHaveBeenCalledWith({ where: {
      scheduleId: "session", recipient: "PENGAJAR", targetPhone: "628111111111", status: "TERJADWAL",
    } });
  });
});
