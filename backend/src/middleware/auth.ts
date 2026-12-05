import type { NextFunction, Request, Response } from "express";
import { UserRole } from "@prisma/client";
import { AppError } from "../errors/app-error.js";
import { verifyAccessToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";

export const requireAuth = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(new AppError(401, "Token autentikasi diperlukan"));
    return;
  }
  try {
    const payload = verifyAccessToken(header.slice(7));
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { isActive: true, role: true, teacher: { select: { id: true, isActive: true } } },
    });
    if (!user?.isActive || user.role !== payload.role) throw new AppError(401, "Akun tidak aktif atau token tidak berlaku");
    if (user.role === UserRole.PENGAJAR && (!user.teacher?.isActive || user.teacher.id !== payload.teacherId)) {
      throw new AppError(403, "Akun pengajar belum terhubung dengan profil pengajar aktif");
    }
    req.auth = { userId: payload.sub, role: payload.role, teacherId: payload.teacherId };
    next();
  } catch (error) {
    next(error instanceof AppError ? error : new AppError(401, "Token tidak valid atau sudah kedaluwarsa"));
  }
};

export const allowRoles = (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      next(new AppError(403, "Anda tidak memiliki izin untuk tindakan ini"));
      return;
    }
    next();
  };
