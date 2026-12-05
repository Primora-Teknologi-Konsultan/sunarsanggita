CREATE TYPE "ScheduleKind" AS ENUM ('REGULER', 'PENGGANTI', 'TRIAL');

CREATE TABLE "jadwal_reguler" (
  "id" UUID NOT NULL,
  "id_siswa" UUID NOT NULL,
  "id_pengajar" UUID NOT NULL,
  "id_instrumen" UUID NOT NULL,
  "hari_dalam_minggu" INTEGER NOT NULL,
  "jam_mulai" VARCHAR(5) NOT NULL,
  "durasi_menit" INTEGER NOT NULL,
  "tanggal_mulai" DATE NOT NULL,
  "tanggal_selesai" DATE NOT NULL,
  "jenis_lokasi" "LocationType" NOT NULL DEFAULT 'STUDIO',
  "id_studio" UUID,
  "alamat_kunjungan" TEXT,
  "catatan_lokasi" TEXT,
  "kapasitas" INTEGER NOT NULL,
  "jenis_pendaftaran" "EnrollmentType" NOT NULL DEFAULT 'REGULER',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "dibuat_oleh" UUID NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "jadwal_reguler_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "jadwal_reguler_hari_check" CHECK ("hari_dalam_minggu" BETWEEN 0 AND 6),
  CONSTRAINT "jadwal_reguler_durasi_check" CHECK ("durasi_menit" IN (30, 60, 90, 120)),
  CONSTRAINT "jadwal_reguler_periode_check" CHECK ("tanggal_selesai" >= "tanggal_mulai")
);

ALTER TABLE "slot_jadwal"
  ADD COLUMN "jenis_sesi" "ScheduleKind" NOT NULL DEFAULT 'REGULER',
  ADD COLUMN "id_jadwal_reguler" UUID,
  ADD COLUMN "id_slot_asal" UUID;

ALTER TABLE "jadwal_reguler" ADD CONSTRAINT "jadwal_reguler_id_siswa_fkey" FOREIGN KEY ("id_siswa") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "jadwal_reguler" ADD CONSTRAINT "jadwal_reguler_id_pengajar_fkey" FOREIGN KEY ("id_pengajar") REFERENCES "pengajar"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "jadwal_reguler" ADD CONSTRAINT "jadwal_reguler_id_instrumen_fkey" FOREIGN KEY ("id_instrumen") REFERENCES "instrumen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "jadwal_reguler" ADD CONSTRAINT "jadwal_reguler_id_studio_fkey" FOREIGN KEY ("id_studio") REFERENCES "studio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "jadwal_reguler" ADD CONSTRAINT "jadwal_reguler_dibuat_oleh_fkey" FOREIGN KEY ("dibuat_oleh") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "slot_jadwal" ADD CONSTRAINT "slot_jadwal_id_jadwal_reguler_fkey" FOREIGN KEY ("id_jadwal_reguler") REFERENCES "jadwal_reguler"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "slot_jadwal" ADD CONSTRAINT "slot_jadwal_id_slot_asal_fkey" FOREIGN KEY ("id_slot_asal") REFERENCES "slot_jadwal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "jadwal_reguler_hari_dalam_minggu_jam_mulai_idx" ON "jadwal_reguler"("hari_dalam_minggu", "jam_mulai");
CREATE INDEX "slot_jadwal_id_jadwal_reguler_idx" ON "slot_jadwal"("id_jadwal_reguler");
