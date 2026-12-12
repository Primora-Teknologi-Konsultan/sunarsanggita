CREATE TABLE "riwayat_status_siswa" (
    "id" UUID NOT NULL,
    "id_siswa" UUID NOT NULL,
    "id_pelaku" UUID NOT NULL,
    "status_lama" "StudentStatus" NOT NULL,
    "status_baru" "StudentStatus" NOT NULL,
    "alasan" TEXT,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "riwayat_status_siswa_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "riwayat_status_siswa_id_siswa_fkey"
        FOREIGN KEY ("id_siswa") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "riwayat_status_siswa_id_pelaku_fkey"
        FOREIGN KEY ("id_pelaku") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "riwayat_status_siswa_id_siswa_dibuat_pada_idx"
ON "riwayat_status_siswa"("id_siswa", "dibuat_pada");
