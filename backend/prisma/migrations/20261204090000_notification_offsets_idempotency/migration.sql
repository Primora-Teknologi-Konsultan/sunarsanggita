ALTER TABLE "notifikasi" ADD COLUMN "jam_offset_pengingat" INTEGER;

UPDATE "notifikasi"
SET "jam_offset_pengingat" = 24
WHERE "jenis" = 'PENGINGAT' AND "jam_offset_pengingat" IS NULL;

CREATE UNIQUE INDEX "notifikasi_pengingat_unik"
ON "notifikasi" ("id_slot", "id_pendaftaran", "penerima_tipe", "jam_offset_pengingat")
WHERE "jenis" = 'PENGINGAT';

ALTER TABLE "notifikasi"
ADD CONSTRAINT "notifikasi_offset_check"
CHECK ("jam_offset_pengingat" IS NULL OR "jam_offset_pengingat" IN (24, 12, 6, 4, 2));
