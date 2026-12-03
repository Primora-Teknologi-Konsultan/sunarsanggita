import { Router } from "express";
import Joi from "joi";
import { authController } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/async-handler.js";
import { loginRateLimit } from "../middleware/login-rate-limit.js";

const loginSchema = Joi.object({
  body: Joi.object({
    email: Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required(),
    password: Joi.string().required(),
  }).required(),
  params: Joi.object().empty({}), query: Joi.object().empty({}),
});

export const authRouter = Router();
authRouter.post("/login", loginRateLimit, validate(loginSchema), asyncHandler(authController.login));
authRouter.get("/me", requireAuth, asyncHandler(authController.me));
