import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { AppError } from "../errors/app-error.js";

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({ success: false, message: error.message, details: error.details });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      res.status(409).json({ success: false, message: "Data tersebut sudah terdaftar" });
      return;
    }
    if (error.code === "P2025") {
      res.status(404).json({ success: false, message: "Data tidak ditemukan" });
      return;
    }
    if (error.code === "P2003") {
      res.status(409).json({ success: false, message: "Data masih digunakan oleh data lain" });
      return;
    }
  }

  if (error instanceof SyntaxError && "status" in error && (error as { status?: number }).status === 400) {
    res.status(400).json({ success: false, message: "Format JSON tidak valid" });
    return;
  }
  const httpStatus = Number((error as { status?: number; statusCode?: number }).status ?? (error as { statusCode?: number }).statusCode);
  if (httpStatus >= 400 && httpStatus < 500) {
    res.status(httpStatus).json({ success: false, message: httpStatus === 413 ? "Ukuran request terlalu besar" : "Request tidak valid" });
    return;
  }

  console.error(error);
  res.status(500).json({ success: false, message: "Terjadi kesalahan pada server" });
};
