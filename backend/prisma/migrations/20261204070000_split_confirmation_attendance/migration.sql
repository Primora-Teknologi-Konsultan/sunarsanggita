CREATE TYPE "ConfirmationStatus" AS ENUM ('MENUNGGU', 'DIKONFIRMASI', 'DIBATALKAN');
CREATE TYPE "AttendanceStatus" AS ENUM ('BELUM_DICATAT', 'HADIR', 'TIDAK_HADIR');

ALTER TABLE "pendaftaran"
  ADD COLUMN "status_konfirmasi" "ConfirmationStatus" NOT NULL DEFAULT 'MENUNGGU',
  ADD COLUMN "status_kehadiran" "AttendanceStatus" NOT NULL DEFAULT 'BELUM_DICATAT';

UPDATE "pendaftaran"
SET
  "status_konfirmasi" = CASE
    WHEN "status" = 'DIBATALKAN' THEN 'DIBATALKAN'::"ConfirmationStatus"
    WHEN "status" IN ('HADIR', 'TIDAK_HADIR') THEN 'DIKONFIRMASI'::"ConfirmationStatus"
    ELSE 'MENUNGGU'::"ConfirmationStatus"
  END,
  "status_kehadiran" = CASE
    WHEN "status" = 'HADIR' THEN 'HADIR'::"AttendanceStatus"
    WHEN "status" = 'TIDAK_HADIR' THEN 'TIDAK_HADIR'::"AttendanceStatus"
    ELSE 'BELUM_DICATAT'::"AttendanceStatus"
  END;

ALTER TABLE "pendaftaran" DROP COLUMN "status";
DROP TYPE "EnrollmentStatus";
