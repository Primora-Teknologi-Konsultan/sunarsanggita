import { Router } from "express";
import Joi from "joi";
import { capacityController } from "../controllers/capacity.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/async-handler.js";

const querySchema = Joi.object({
  body: Joi.object().empty({}), params: Joi.object().empty({}),
  query: Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
    startTime: Joi.string().pattern(/^([01]\d|2[0-3]):(00|30)$/).required(),
  }),
});

export const capacityRouter = Router();
capacityRouter.use(requireAuth);
capacityRouter.get("/studios", validate(querySchema), asyncHandler(capacityController.studios));
