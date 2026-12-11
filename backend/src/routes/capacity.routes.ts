import { Router } from "express";
import Joi from "joi";
import { capacityController } from "../controllers/capacity.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/async-handler.js";

const querySchema = Joi.object({
  body: Joi.object().empty({}), params: Joi.object().empty({}),
  query: Joi.object({
    date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).custom((value, helpers) => {
      const [year, month, day] = value.split("-").map(Number);
      const parsed = new Date(Date.UTC(year, month - 1, day));
      if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() + 1 !== month || parsed.getUTCDate() !== day) {
        return helpers.error("date.format");
      }
      return value;
    }).messages({ "date.format": "Tanggal tidak valid" }).required(),
    excludeScheduleId: Joi.string().guid({ version: "uuidv4" }),
    startTime: Joi.string().pattern(/^([01]\d|2[0-3]):(00|30)$/).required(),
  }),
});

export const capacityRouter = Router();
capacityRouter.use(requireAuth);
capacityRouter.get("/studios", validate(querySchema), asyncHandler(capacityController.studios));
