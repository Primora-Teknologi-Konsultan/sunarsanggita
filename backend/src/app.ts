import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { AppError } from "./errors/app-error.js";
import { errorHandler } from "./middleware/error-handler.js";
import { apiRouter } from "./routes/index.js";

export const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: env.frontendUrl }));
app.use(express.json({
  limit: "1mb",
  verify: (req, _res, buffer) => {
    (req as typeof req & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
  },
}));
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));
app.use("/api", apiRouter);
app.use((_req, _res, next) => next(new AppError(404, "Endpoint tidak ditemukan")));
app.use(errorHandler);
