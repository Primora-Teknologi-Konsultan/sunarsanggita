ALTER TYPE "StudentStatus" ADD VALUE IF NOT EXISTS 'CALON';
ALTER TYPE "StudentStatus" ADD VALUE IF NOT EXISTS 'TRIAL_TERJADWAL';
ALTER TYPE "StudentStatus" ADD VALUE IF NOT EXISTS 'TRIAL_SELESAI';
ALTER TYPE "StudentStatus" ADD VALUE IF NOT EXISTS 'MENUNGGU_KEPUTUSAN';
ALTER TYPE "StudentStatus" ADD VALUE IF NOT EXISTS 'CUTI';
ALTER TYPE "StudentStatus" ADD VALUE IF NOT EXISTS 'BERHENTI';
ALTER TYPE "StudentStatus" ADD VALUE IF NOT EXISTS 'TIDAK_LANJUT';
ALTER TYPE "SummarySource" ADD VALUE IF NOT EXISTS 'GEMINI';

CREATE TABLE "cabang" (
  "id" UUID NOT NULL,
  "nama_cabang" VARCHAR(100) NOT NULL,
  "alamat" TEXT NOT NULL,
  "url_maps" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "cabang_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "cabang_nama_cabang_key" ON "cabang"("nama_cabang");
INSERT INTO "cabang" ("id", "nama_cabang", "alamat", "updated_at")
VALUES ('00000000-0000-4000-8000-000000000001', 'Cabang Utama', 'Alamat cabang perlu dilengkapi', CURRENT_TIMESTAMP);

ALTER TABLE "studio" ADD COLUMN "id_cabang" UUID;
UPDATE "studio" SET "id_cabang" = '00000000-0000-4000-8000-000000000001' WHERE "id_cabang" IS NULL;
ALTER TABLE "studio" ALTER COLUMN "id_cabang" SET NOT NULL;
ALTER TABLE "studio" ADD CONSTRAINT "studio_id_cabang_fkey"
  FOREIGN KEY ("id_cabang") REFERENCES "cabang"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "pengajar" ADD COLUMN "kode_pengajar" VARCHAR(20);
WITH numbered AS (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "id") AS number FROM "pengajar"
)
UPDATE "pengajar" p
SET "kode_pengajar" = 'PGJ-' || LPAD(numbered.number::TEXT, 4, '0')
FROM numbered WHERE p."id" = numbered."id";
ALTER TABLE "pengajar" ALTER COLUMN "kode_pengajar" SET NOT NULL;
CREATE UNIQUE INDEX "pengajar_kode_pengajar_key" ON "pengajar"("kode_pengajar");

ALTER TABLE "siswa" ALTER COLUMN "id_wali" DROP NOT NULL;
ALTER TABLE "siswa" ADD COLUMN "nama_panggilan" VARCHAR(100);
ALTER TABLE "siswa" ADD COLUMN "tanggal_lahir" DATE;
ALTER TABLE "siswa" ADD COLUMN "alamat" TEXT;
ALTER TABLE "siswa" ADD COLUMN "catatan" TEXT;
ALTER TABLE "siswa" ADD COLUMN "no_whatsapp" VARCHAR(20);

ALTER TABLE "slot_jadwal" ADD COLUMN "catatan_lokasi" TEXT;

CREATE TABLE "siswa_instrumen" (
  "id_siswa" UUID NOT NULL,
  "id_instrumen" UUID NOT NULL,
  "instrumen_utama" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "siswa_instrumen_pkey" PRIMARY KEY ("id_siswa", "id_instrumen")
);
ALTER TABLE "siswa_instrumen" ADD CONSTRAINT "siswa_instrumen_id_siswa_fkey"
  FOREIGN KEY ("id_siswa") REFERENCES "siswa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "siswa_instrumen" ADD CONSTRAINT "siswa_instrumen_id_instrumen_fkey"
  FOREIGN KEY ("id_instrumen") REFERENCES "instrumen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "pengajar_studio" (
  "id_pengajar" UUID NOT NULL,
  "id_studio" UUID NOT NULL,
  CONSTRAINT "pengajar_studio_pkey" PRIMARY KEY ("id_pengajar", "id_studio")
);
ALTER TABLE "pengajar_studio" ADD CONSTRAINT "pengajar_studio_id_pengajar_fkey"
  FOREIGN KEY ("id_pengajar") REFERENCES "pengajar"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "pengajar_studio" ADD CONSTRAINT "pengajar_studio_id_studio_fkey"
  FOREIGN KEY ("id_studio") REFERENCES "studio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Existing demo/business rows receive safe defaults and can be refined through the API later.
INSERT INTO "siswa_instrumen" ("id_siswa", "id_instrumen", "instrumen_utama")
SELECT s."id", i."id", true FROM "siswa" s
CROSS JOIN LATERAL (SELECT "id" FROM "instrumen" ORDER BY "nama_instrumen" LIMIT 1) i
ON CONFLICT DO NOTHING;

INSERT INTO "pengajar_studio" ("id_pengajar", "id_studio")
SELECT p."id", s."id" FROM "pengajar" p CROSS JOIN "studio" s
ON CONFLICT DO NOTHING;
