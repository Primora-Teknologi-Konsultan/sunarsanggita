import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "@prisma/client";
import { AppError } from "../errors/app-error.js";
import { verifyAccessToken } from "../lib/jwt.js";

export const requireAuth = (req: Request, _res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(new AppError(401, "Token autentikasi diperlukan"));
    return;
  }
  try {
    const payload = verifyAccessToken(header.slice(7));
    req.auth = { userId: payload.sub, role: payload.role, teacherId: payload.teacherId };
    next();
  } catch {
    next(new AppError(401, "Token tidak valid atau sudah kedaluwarsa"));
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
