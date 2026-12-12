import { app } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { notificationService } from "./services/notification.service.js";
import { wahaService } from "./services/waha.service.js";

const server = app.listen(env.port, () => {
  console.log(`API berjalan di http://localhost:${env.port}`);
});

let workerRunning = false;
const notificationWorker = setInterval(() => {
  if (!wahaService.isConfigured() || workerRunning) return;
  workerRunning = true;
  void notificationService.processDue("waha")
    .catch((error) => console.error("Worker notifikasi WAHA gagal:", error))
    .finally(() => { workerRunning = false; });
}, 60_000);
notificationWorker.unref();

const shutdown = async (signal: string) => {
  console.log(`${signal} diterima, menutup server...`);
  clearInterval(notificationWorker);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
