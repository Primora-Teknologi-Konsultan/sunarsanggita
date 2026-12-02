CREATE TYPE "LocationType" AS ENUM ('STUDIO', 'VISIT');

ALTER TABLE "slot_jadwal"
  ADD COLUMN "jenis_lokasi" "LocationType" NOT NULL DEFAULT 'STUDIO',
  ADD COLUMN "alamat_kunjungan" TEXT,
  ALTER COLUMN "id_studio" DROP NOT NULL;

ALTER TABLE "slot_jadwal"
  ADD CONSTRAINT "slot_jadwal_lokasi_valid" CHECK (
    ("jenis_lokasi" = 'STUDIO' AND "id_studio" IS NOT NULL AND "alamat_kunjungan" IS NULL)
    OR
    ("jenis_lokasi" = 'VISIT' AND "id_studio" IS NULL AND length(trim("alamat_kunjungan")) > 0)
  );
