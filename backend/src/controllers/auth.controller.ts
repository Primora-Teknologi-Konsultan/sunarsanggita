import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { AppError } from "../errors/app-error.js";
import { signAccessToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";
import { clearLoginFailures, recordLoginFailure } from "../middleware/login-rate-limit.js";
import { UserRole } from "@prisma/client";

export const authController = {
  async login(req: Request, res: Response) {
    const isAdminLogin = Boolean(req.body.username);
    const user = isAdminLogin
      ? await prisma.user.findUnique({ where: { username: req.body.username }, include: { teacher: true } })
      : (await prisma.teacher.findUnique({
          where: { teacherCode: req.body.teacherCode },
          include: { user: { include: { teacher: true } } },
        }))?.user;
    const secret = isAdminLogin ? req.body.password : req.body.pin;
    const expectedRole = isAdminLogin ? UserRole.ADMIN : UserRole.PENGAJAR;
    if (!user?.isActive || user.role !== expectedRole || !await bcrypt.compare(secret, user.passwordHash)) {
      recordLoginFailure(req);
      throw new AppError(401, "Identitas atau kredensial login salah");
    }
    clearLoginFailures(req, res);
    const token = signAccessToken({ sub: user.id, role: user.role, teacherId: user.teacher?.id });
    res.json({
      success: true,
      data: {
        accessToken: token,
        tokenType: "Bearer",
        user: {
          id: user.id, name: user.name, username: user.username, email: user.email,
          role: user.role, teacherId: user.teacher?.id, teacherCode: user.teacher?.teacherCode,
        },
      },
    });
  },
  async me(req: Request, res: Response) {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      select: {
        id: true, name: true, username: true, email: true, role: true, isActive: true,
        teacher: { select: { id: true, teacherCode: true } },
      },
    });
    if (!user?.isActive) throw new AppError(401, "Akun tidak aktif");
    res.json({ success: true, data: user });
  },
};
