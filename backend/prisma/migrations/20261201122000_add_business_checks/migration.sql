-- Constraint sederhana yang tidak dapat diekspresikan langsung oleh Prisma schema.
ALTER TABLE "studio"
  ADD CONSTRAINT "studio_kapasitas_maks_positive" CHECK ("kapasitas_maks" > 0);

ALTER TABLE "slot_jadwal"
  ADD CONSTRAINT "slot_jadwal_kapasitas_positive" CHECK ("kapasitas" > 0),
  ADD CONSTRAINT "slot_jadwal_waktu_valid" CHECK ("waktu_selesai" > "waktu_mulai");

ALTER TABLE "notifikasi"
  ADD CONSTRAINT "notifikasi_jumlah_percobaan_nonnegative" CHECK ("jumlah_percobaan" >= 0),
  ADD CONSTRAINT "notifikasi_nomor_tujuan_not_blank" CHECK (length(trim("nomor_tujuan")) > 0);
