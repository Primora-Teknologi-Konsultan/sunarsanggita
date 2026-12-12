import { Router } from "express";
import { wahaWebhookController } from "../controllers/waha-webhook.controller.js";
import { asyncHandler } from "../utils/async-handler.js";

export const wahaWebhookRouter = Router();
wahaWebhookRouter.post("/", asyncHandler(wahaWebhookController.receive));
