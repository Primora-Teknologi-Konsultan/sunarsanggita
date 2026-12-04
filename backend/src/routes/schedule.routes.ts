import { Router } from "express";
import { UserRole } from "@prisma/client";
import { scheduleController } from "../controllers/schedule.controller.js";
import { validate } from "../middleware/validate.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/async-handler.js";
import {
  createScheduleSchema,
  createScheduleWithEnrollmentSchema,
  createRecurringScheduleSchema,
  createReplacementScheduleSchema,
  enrollStudentSchema,
  listSchedulesSchema,
  scheduleIdSchema,
  updateScheduleSchema,
} from "../validators/schedule.validator.js";

export const scheduleRouter = Router();

scheduleRouter.use(requireAuth);
scheduleRouter.get("/", validate(listSchedulesSchema), asyncHandler(scheduleController.list));
scheduleRouter.get("/recurring", allowRoles(UserRole.ADMIN), asyncHandler(scheduleController.listRecurring));
scheduleRouter.post("/recurring-with-enrollment", allowRoles(UserRole.ADMIN), validate(createRecurringScheduleSchema), asyncHandler(scheduleController.createRecurring));
scheduleRouter.get("/:id", validate(scheduleIdSchema), asyncHandler(scheduleController.getById));
scheduleRouter.get("/:id/history", validate(scheduleIdSchema), asyncHandler(scheduleController.history));
scheduleRouter.post("/with-enrollment", allowRoles(UserRole.ADMIN), validate(createScheduleWithEnrollmentSchema), asyncHandler(scheduleController.createWithEnrollment));
scheduleRouter.post("/", allowRoles(UserRole.ADMIN), validate(createScheduleSchema), asyncHandler(scheduleController.create));
scheduleRouter.patch("/:id", allowRoles(UserRole.ADMIN), validate(updateScheduleSchema), asyncHandler(scheduleController.update));
scheduleRouter.post("/:id/replacement", allowRoles(UserRole.ADMIN), validate(createReplacementScheduleSchema), asyncHandler(scheduleController.createReplacement));
scheduleRouter.delete("/:id", allowRoles(UserRole.ADMIN), validate(scheduleIdSchema), asyncHandler(scheduleController.remove));
scheduleRouter.post("/:id/enrollments", allowRoles(UserRole.ADMIN), validate(enrollStudentSchema), asyncHandler(scheduleController.enroll));
