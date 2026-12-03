import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/app-error.js";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, { count: number; resetsAt: number }>();

export const loginRateLimit = (req: Request, res: Response, next: NextFunction): void => {
  const now = Date.now();
  const key = req.ip ?? req.socket.remoteAddress ?? "unknown";
  const current = attempts.get(key);
  const entry = !current || current.resetsAt <= now
    ? { count: 0, resetsAt: now + WINDOW_MS }
    : current;

  entry.count += 1;
  attempts.set(key, entry);
  res.setHeader("RateLimit-Limit", MAX_ATTEMPTS);
  res.setHeader("RateLimit-Remaining", Math.max(0, MAX_ATTEMPTS - entry.count));
  res.setHeader("RateLimit-Reset", Math.ceil(entry.resetsAt / 1000));

  if (entry.count > MAX_ATTEMPTS) {
    next(new AppError(429, "Terlalu banyak percobaan login. Coba kembali dalam 15 menit."));
    return;
  }
  next();
};

