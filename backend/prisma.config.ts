import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Generate only needs a valid URL during image build; runtime receives the real secret.
    url: process.env.DATABASE_URL ?? "postgresql://unused:unused@localhost:5432/unused",
  },
});
