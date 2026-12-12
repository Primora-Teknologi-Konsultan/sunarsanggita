import { Router } from "express";
import Joi from "joi";
import { UserRole } from "@prisma/client";
import { notificationController } from "../controllers/notification.controller.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/async-handler.js";

const listSchema = Joi.object({
  body: Joi.object().empty({}), params: Joi.object().empty({}),
  query: Joi.object({
    status: Joi.string().valid("TERJADWAL", "DIPROSES", "TERKIRIM", "GAGAL"),
    type: Joi.string().valid("KONFIRMASI", "PENGINGAT", "PERUBAHAN_JADWAL", "PEMBATALAN"),
    recipient: Joi.string().valid("WALI", "PENGAJAR"),
    from: Joi.date().iso(),
    to: Joi.date().iso().min(Joi.ref("from")),
    search: Joi.string().trim().max(100),
  }),
});
const idSchema = Joi.object({
  body: Joi.object().empty({}),
  params: Joi.object({ id: Joi.string().guid({ version: "uuidv4" }).required() }),
  query: Joi.object().empty({}),
});
export const notificationRouter = Router();
notificationRouter.use(requireAuth, allowRoles(UserRole.ADMIN));
notificationRouter.get("/", validate(listSchema), asyncHandler(notificationController.list));
notificationRouter.post("/process-mock", asyncHandler(notificationController.processMock));
notificationRouter.post("/process", asyncHandler(notificationController.processWaha));
notificationRouter.post("/:id/retry", validate(idSchema), asyncHandler(notificationController.retry));
