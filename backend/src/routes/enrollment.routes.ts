import { Router } from "express";
import Joi from "joi";
import { UserRole } from "@prisma/client";
import { enrollmentController } from "../controllers/enrollment.controller.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/async-handler.js";

const id = Joi.string().guid({ version: "uuidv4" }).required();
const idSchema = Joi.object({ body: Joi.object().empty({}), params: Joi.object({ id }), query: Joi.object().empty({}) });
const statusSchema = Joi.object({
  body: Joi.object({ status: Joi.string().valid("TERDAFTAR", "DIBATALKAN", "HADIR", "TIDAK_HADIR").required() }).required(),
  params: Joi.object({ id }), query: Joi.object().empty({}),
});

export const enrollmentRouter = Router();
enrollmentRouter.use(requireAuth);
enrollmentRouter.get("/:id", validate(idSchema), asyncHandler(enrollmentController.get));
enrollmentRouter.patch("/:id/status", allowRoles(UserRole.ADMIN, UserRole.PENGAJAR), validate(statusSchema), asyncHandler(enrollmentController.updateStatus));
