import { Router } from "express";
import { UserRole } from "@prisma/client";
import {
  guardianController,
  branchController,
  instrumentController,
  studentController,
  studioController,
  teacherController,
} from "../controllers/master.controller.js";
import { validate } from "../middleware/validate.js";
import { allowRoles, requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/async-handler.js";
import {
  createGuardianSchema,
  createBranchSchema,
  createInstrumentSchema,
  createStudentSchema,
  createStudioSchema,
  createTeacherSchema,
  idSchema,
  updateGuardianSchema,
  updateBranchSchema,
  updateInstrumentSchema,
  updateStudentSchema,
  updateStudioSchema,
  updateTeacherSchema,
} from "../validators/master.validator.js";

type Controller = {
  list: Parameters<typeof asyncHandler>[0];
  get: Parameters<typeof asyncHandler>[0];
  create: Parameters<typeof asyncHandler>[0];
  update: Parameters<typeof asyncHandler>[0];
  remove: Parameters<typeof asyncHandler>[0];
};

const crudRouter = (
  controller: Controller,
  createSchema: Parameters<typeof validate>[0],
  updateSchema: Parameters<typeof validate>[0],
  adminOnlyRead = false,
) => {
  const router = Router();
  router.use(requireAuth);
  const readGuard = adminOnlyRead ? allowRoles(UserRole.ADMIN) : (_req: any, _res: any, next: any) => next();
  router.get("/", readGuard, asyncHandler(controller.list));
  router.get("/:id", readGuard, validate(idSchema), asyncHandler(controller.get));
  router.post("/", allowRoles(UserRole.ADMIN), validate(createSchema), asyncHandler(controller.create));
  router.patch("/:id", allowRoles(UserRole.ADMIN), validate(updateSchema), asyncHandler(controller.update));
  router.delete("/:id", allowRoles(UserRole.ADMIN), validate(idSchema), asyncHandler(controller.remove));
  return router;
};

export const instrumentRouter = crudRouter(instrumentController, createInstrumentSchema, updateInstrumentSchema);
export const branchRouter = crudRouter(branchController, createBranchSchema, updateBranchSchema);
export const studioRouter = crudRouter(studioController, createStudioSchema, updateStudioSchema);
export const guardianRouter = crudRouter(guardianController, createGuardianSchema, updateGuardianSchema, true);
export const studentRouter = crudRouter(studentController, createStudentSchema, updateStudentSchema, true);
studentRouter.get("/:id/status-history", allowRoles(UserRole.ADMIN), validate(idSchema), asyncHandler(studentController.listStatusHistory));
export const teacherRouter = crudRouter(teacherController, createTeacherSchema, updateTeacherSchema, true);
