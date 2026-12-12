import { Router } from "express";
import Joi from "joi";
import { UserRole } from "@prisma/client";
import { enrollmentController } from "../controllers/enrollment.controller.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/async-handler.js";

const id = Joi.string().guid({ version: "uuidv4" }).required();
const idSchema = Joi.object({ body: Joi.object().empty({}), params: Joi.object({ id }), query: Joi.object().empty({}) });
const confirmationSchema = Joi.object({
  body: Joi.object({ confirmationStatus: Joi.string().valid("MENUNGGU", "DIKONFIRMASI", "DIBATALKAN").required() }).required(),
  params: Joi.object({ id }), query: Joi.object().empty({}),
});
const attendanceSchema = Joi.object({
  body: Joi.object({ attendanceStatus: Joi.string().valid("BELUM_DICATAT", "HADIR", "TIDAK_HADIR").required() }).required(),
  params: Joi.object({ id }), query: Joi.object().empty({}),
});

export const enrollmentRouter = Router();
enrollmentRouter.use(requireAuth);
enrollmentRouter.get("/:id", validate(idSchema), asyncHandler(enrollmentController.get));
enrollmentRouter.patch("/:id/confirmation", allowRoles(UserRole.ADMIN), validate(confirmationSchema), asyncHandler(enrollmentController.updateConfirmation));
enrollmentRouter.patch("/:id/attendance", allowRoles(UserRole.ADMIN, UserRole.PENGAJAR), validate(attendanceSchema), asyncHandler(enrollmentController.updateAttendance));

enrollmentRouter.post("/:id/transfer", allowRoles(UserRole.ADMIN), validate(Joi.object({
  body: Joi.object({ targetScheduleId: id, reason: Joi.string().trim().min(1).max(1000).required() }).required(),
  params: Joi.object({ id }), query: Joi.object().empty({}),
})), asyncHandler(enrollmentController.transfer));
