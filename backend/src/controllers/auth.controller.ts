import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { AppError } from "../errors/app-error.js";
import { signAccessToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

export const authController = {
  async login(req: Request, res: Response) {
    const user = await prisma.user.findUnique({ where: { email: req.body.email }, include: { teacher: true } });
    if (!user?.isActive || !await bcrypt.compare(req.body.password, user.passwordHash)) {
      throw new AppError(401, "Email atau password salah");
    }
    const token = signAccessToken({ sub: user.id, role: user.role, teacherId: user.teacher?.id });
    res.json({
      success: true,
      data: {
        accessToken: token,
        tokenType: "Bearer",
        user: { id: user.id, name: user.name, email: user.email, role: user.role, teacherId: user.teacher?.id },
      },
    });
  },
  async me(req: Request, res: Response) {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      select: { id: true, name: true, email: true, role: true, isActive: true, teacher: { select: { id: true } } },
    });
    if (!user?.isActive) throw new AppError(401, "Akun tidak aktif");
    res.json({ success: true, data: user });
  },
};
