CREATE TABLE "pesan_wali" (
  "id" UUID NOT NULL,
  "id_wali" UUID,
  "sesi_waha" VARCHAR(100) NOT NULL,
  "id_pesan_eksternal" TEXT NOT NULL,
  "isi_pesan" TEXT NOT NULL,
  "waktu_diterima" TIMESTAMPTZ NOT NULL,
  "klasifikasi" TEXT,
  "waktu_klasifikasi" TIMESTAMPTZ,
  "model_ai" TEXT,

  CONSTRAINT "pesan_wali_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "pesan_wali_id_wali_fkey" FOREIGN KEY ("id_wali")
    REFERENCES "wali"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "pesan_wali_sesi_id_eksternal_key"
  ON "pesan_wali" ("sesi_waha", "id_pesan_eksternal");

CREATE INDEX "pesan_wali_wali_waktu_idx"
  ON "pesan_wali" ("id_wali", "waktu_diterima");
