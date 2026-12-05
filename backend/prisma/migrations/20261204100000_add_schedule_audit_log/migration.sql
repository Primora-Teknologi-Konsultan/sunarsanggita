CREATE TYPE "ScheduleAuditAction" AS ENUM ('DIUBAH', 'DIBATALKAN', 'PENGGANTI_DIBUAT');

CREATE TABLE "log_perubahan_jadwal" (
    "id" UUID NOT NULL,
    "id_slot" UUID NOT NULL,
    "id_pelaku" UUID NOT NULL,
    "aksi" "ScheduleAuditAction" NOT NULL,
    "data_lama" JSONB,
    "data_baru" JSONB,
    "alasan" TEXT,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_perubahan_jadwal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "log_perubahan_jadwal_id_slot_dibuat_pada_idx"
ON "log_perubahan_jadwal"("id_slot", "dibuat_pada");

ALTER TABLE "log_perubahan_jadwal"
ADD CONSTRAINT "log_perubahan_jadwal_id_slot_fkey"
FOREIGN KEY ("id_slot") REFERENCES "slot_jadwal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "log_perubahan_jadwal"
ADD CONSTRAINT "log_perubahan_jadwal_id_pelaku_fkey"
FOREIGN KEY ("id_pelaku") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
