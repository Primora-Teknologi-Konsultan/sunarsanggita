import type { Response } from "express";

export const ok = (res: Response, data: unknown) => res.json({ success: true, data });
export const created = (res: Response, message: string, data: unknown) =>
  res.status(201).json({ success: true, message, data });
export const updated = (res: Response, message: string, data: unknown) =>
  res.json({ success: true, message, data });
export const removed = (res: Response) => res.status(204).send();
