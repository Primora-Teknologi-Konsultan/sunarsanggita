import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/app-error.js";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ACCOUNT_ATTEMPTS = 5;
const MAX_IP_ATTEMPTS = 30;
const MAX_IDENTIFIER_LENGTH = 64;

type RateEntry = { count: number; resetsAt: number };

const accountAttempts = new Map<string, RateEntry>();
const ipAttempts = new Map<string, RateEntry>();

const pruneExpired = (map: Map<string, RateEntry>, now: number): void => {
  for (const [key, entry] of map) {
    if (entry.resetsAt <= now) map.delete(key);
  }
};

const getClientIp = (req: Request): string =>
  (req.ip ?? req.socket.remoteAddress ?? "unknown").slice(0, MAX_IDENTIFIER_LENGTH);

const getAccountIdentifier = (req: Request): string => {
  const body = req.body as { username?: unknown; teacherCode?: unknown } | undefined;
  if (typeof body?.username === "string" && body.username.trim()) {
    return `u:${body.username.trim().toLowerCase().slice(0, MAX_IDENTIFIER_LENGTH)}`;
  }
  if (typeof body?.teacherCode === "string" && body.teacherCode.trim()) {
    return `t:${body.teacherCode.trim().toUpperCase().slice(0, MAX_IDENTIFIER_LENGTH)}`;
  }
  return "unknown";
};

const getAccountKey = (req: Request): string => `${getClientIp(req)}|${getAccountIdentifier(req)}`;

const getActiveEntry = (map: Map<string, RateEntry>, key: string, now: number): RateEntry | undefined => {
  const entry = map.get(key);
  if (!entry) return undefined;
  if (entry.resetsAt <= now) {
    map.delete(key);
    return undefined;
  }
  return entry;
};

const incrementBucket = (map: Map<string, RateEntry>, key: string, now: number): RateEntry => {
  const existing = getActiveEntry(map, key, now);
  const entry = existing ?? { count: 0, resetsAt: now + WINDOW_MS };
  entry.count += 1;
  map.set(key, entry);
  return entry;
};

export const recordLoginFailure = (req: Request): void => {
  const now = Date.now();
  pruneExpired(accountAttempts, now);
  pruneExpired(ipAttempts, now);
  incrementBucket(accountAttempts, getAccountKey(req), now);
  incrementBucket(ipAttempts, getClientIp(req), now);
};

export const clearLoginFailures = (req: Request, res?: Response): void => {
  accountAttempts.delete(getAccountKey(req));
  res?.setHeader("RateLimit-Remaining", MAX_ACCOUNT_ATTEMPTS);
};

export const resetLoginRateLimits = (): void => {
  accountAttempts.clear();
  ipAttempts.clear();
};

export const loginRateLimit = (req: Request, res: Response, next: NextFunction): void => {
  const now = Date.now();
  pruneExpired(accountAttempts, now);
  pruneExpired(ipAttempts, now);

  const accountEntry = getActiveEntry(accountAttempts, getAccountKey(req), now);
  const ipEntry = getActiveEntry(ipAttempts, getClientIp(req), now);

  const accountCount = accountEntry?.count ?? 0;
  const ipCount = ipEntry?.count ?? 0;
  const accountExceeded = accountCount >= MAX_ACCOUNT_ATTEMPTS;
  const ipExceeded = ipCount >= MAX_IP_ATTEMPTS;

  const remaining = ipExceeded ? 0 : Math.max(0, MAX_ACCOUNT_ATTEMPTS - accountCount);
  const resetsAt = (ipExceeded ? ipEntry?.resetsAt : accountEntry?.resetsAt) ?? (now + WINDOW_MS);

  res.setHeader("RateLimit-Limit", MAX_ACCOUNT_ATTEMPTS);
  res.setHeader("RateLimit-Remaining", remaining);
  res.setHeader("RateLimit-Reset", Math.ceil(resetsAt / 1000));

  if (accountExceeded || ipExceeded) {
    next(new AppError(429, "Terlalu banyak percobaan login. Coba kembali dalam 15 menit."));
    return;
  }
  next();
};
