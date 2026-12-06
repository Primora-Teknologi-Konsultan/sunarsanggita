BEGIN;

ALTER TABLE "jadwal_reguler"
  DROP CONSTRAINT "jadwal_reguler_durasi_check",
  ADD CONSTRAINT "jadwal_reguler_durasi_check"
    CHECK ("durasi_menit" > 0 AND "durasi_menit" % 30 = 0);

ALTER TABLE "notifikasi"
  DROP CONSTRAINT "notifikasi_offset_check",
  ADD CONSTRAINT "notifikasi_offset_check"
    CHECK ("jam_offset_pengingat" > 0);

COMMIT;
