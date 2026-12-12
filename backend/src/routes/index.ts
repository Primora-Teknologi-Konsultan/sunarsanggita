import { Router } from "express";
import { scheduleRouter } from "./schedule.routes.js";
import { authRouter } from "./auth.routes.js";
import { enrollmentRouter } from "./enrollment.routes.js";
import { notificationRouter } from "./notification.routes.js";
import { capacityRouter } from "./capacity.routes.js";
import { wahaWebhookRouter } from "./waha-webhook.routes.js";
import { branchRouter, guardianRouter, instrumentRouter, studentRouter, studioRouter, teacherRouter } from "./master.routes.js";

export const apiRouter = Router();

apiRouter.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Sunar Sanggita Scheduling API",
    documentation: "/api/health",
    endpoints: {
      login: "POST /api/auth/login",
      profile: "GET /api/auth/me",
      schedules: "GET /api/schedules",
      teachers: "GET /api/teachers",
      students: "GET /api/students",
    },
  });
});

apiRouter.get("/health", (_req, res) => {
  res.json({ success: true, message: "API berjalan", timestamp: new Date().toISOString() });
});
apiRouter.use("/auth", authRouter);
apiRouter.use("/webhooks/waha", wahaWebhookRouter);
apiRouter.use("/enrollments", enrollmentRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use("/capacity", capacityRouter);
apiRouter.use("/schedules", scheduleRouter);
apiRouter.use("/instruments", instrumentRouter);
apiRouter.use("/branches", branchRouter);
apiRouter.use("/studios", studioRouter);
apiRouter.use("/guardians", guardianRouter);
apiRouter.use("/students", studentRouter);
apiRouter.use("/teachers", teacherRouter);
