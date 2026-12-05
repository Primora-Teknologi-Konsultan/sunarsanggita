-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'PENGAJAR');

-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('AKTIF', 'NONAKTIF');

-- CreateEnum
CREATE TYPE "ScheduleStatus" AS ENUM ('DIBUKA', 'DITUTUP', 'DIBATALKAN', 'SELESAI');

-- CreateEnum
CREATE TYPE "EnrollmentType" AS ENUM ('REGULER', 'TRIAL');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('TERDAFTAR', 'DIBATALKAN', 'HADIR', 'TIDAK_HADIR');

-- CreateEnum
CREATE TYPE "RecipientType" AS ENUM ('WALI', 'PENGAJAR');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('KONFIRMASI', 'PENGINGAT', 'PERUBAHAN_JADWAL', 'PEMBATALAN');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('WHATSAPP', 'EMAIL', 'IN_APP');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('TERJADWAL', 'DIPROSES', 'TERKIRIM', 'GAGAL');

-- CreateEnum
CREATE TYPE "SummarySource" AS ENUM ('TEMPLATE', 'OPENAI');

-- CreateTable
CREATE TABLE "pengguna" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengajar" (
    "id" UUID NOT NULL,
    "id_pengguna" UUID NOT NULL,
    "no_whatsapp" VARCHAR(20) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "pengajar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "instrumen" (
    "id" UUID NOT NULL,
    "nama_instrumen" VARCHAR(100) NOT NULL,

    CONSTRAINT "instrumen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengajar_instrumen" (
    "id_pengajar" UUID NOT NULL,
    "id_instrumen" UUID NOT NULL,

    CONSTRAINT "pengajar_instrumen_pkey" PRIMARY KEY ("id_pengajar","id_instrumen")
);

-- CreateTable
CREATE TABLE "studio" (
    "id" UUID NOT NULL,
    "nama_studio" VARCHAR(100) NOT NULL,
    "alamat" TEXT NOT NULL,
    "kapasitas_maks" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "studio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wali" (
    "id" UUID NOT NULL,
    "nama_wali" VARCHAR(100) NOT NULL,
    "no_whatsapp" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "wali_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "siswa" (
    "id" UUID NOT NULL,
    "id_wali" UUID NOT NULL,
    "nama_siswa" VARCHAR(100) NOT NULL,
    "status" "StudentStatus" NOT NULL DEFAULT 'AKTIF',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "siswa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slot_jadwal" (
    "id" UUID NOT NULL,
    "waktu_mulai" TIMESTAMPTZ NOT NULL,
    "waktu_selesai" TIMESTAMPTZ NOT NULL,
    "id_pengajar" UUID NOT NULL,
    "id_instrumen" UUID NOT NULL,
    "id_studio" UUID NOT NULL,
    "kapasitas" INTEGER NOT NULL,
    "status" "ScheduleStatus" NOT NULL DEFAULT 'DIBUKA',
    "dibuat_oleh" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "slot_jadwal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pendaftaran" (
    "id" UUID NOT NULL,
    "id_slot" UUID NOT NULL,
    "id_siswa" UUID NOT NULL,
    "jenis" "EnrollmentType" NOT NULL,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'TERDAFTAR',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pendaftaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifikasi" (
    "id" UUID NOT NULL,
    "jenis" "NotificationType" NOT NULL,
    "penerima_tipe" "RecipientType" NOT NULL,
    "nomor_tujuan" VARCHAR(20) NOT NULL,
    "id_pendaftaran" UUID,
    "id_slot" UUID NOT NULL,
    "kanal" "NotificationChannel" NOT NULL,
    "isi_pesan" TEXT NOT NULL,
    "waktu_dijadwalkan" TIMESTAMPTZ NOT NULL,
    "waktu_dikirim" TIMESTAMPTZ,
    "status" "NotificationStatus" NOT NULL DEFAULT 'TERJADWAL',
    "id_pesan_eksternal" VARCHAR(255),
    "pesan_error" TEXT,
    "jumlah_percobaan" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ringkasan_jadwal_ai" (
    "id" UUID NOT NULL,
    "id_pengajar" UUID NOT NULL,
    "tanggal" DATE NOT NULL,
    "isi_ringkasan" TEXT NOT NULL,
    "sumber" "SummarySource" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ringkasan_jadwal_ai_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_email_key" ON "pengguna"("email");

-- CreateIndex
CREATE UNIQUE INDEX "pengajar_id_pengguna_key" ON "pengajar"("id_pengguna");

-- CreateIndex
CREATE UNIQUE INDEX "instrumen_nama_instrumen_key" ON "instrumen"("nama_instrumen");

-- CreateIndex
CREATE UNIQUE INDEX "studio_nama_studio_key" ON "studio"("nama_studio");

-- CreateIndex
CREATE INDEX "slot_jadwal_id_pengajar_waktu_mulai_waktu_selesai_idx" ON "slot_jadwal"("id_pengajar", "waktu_mulai", "waktu_selesai");

-- CreateIndex
CREATE INDEX "slot_jadwal_id_studio_waktu_mulai_waktu_selesai_idx" ON "slot_jadwal"("id_studio", "waktu_mulai", "waktu_selesai");

-- CreateIndex
CREATE INDEX "pendaftaran_id_siswa_idx" ON "pendaftaran"("id_siswa");

-- CreateIndex
CREATE UNIQUE INDEX "pendaftaran_id_slot_id_siswa_key" ON "pendaftaran"("id_slot", "id_siswa");

-- CreateIndex
CREATE INDEX "notifikasi_status_waktu_dijadwalkan_idx" ON "notifikasi"("status", "waktu_dijadwalkan");

-- CreateIndex
CREATE UNIQUE INDEX "ringkasan_jadwal_ai_id_pengajar_tanggal_key" ON "ringkasan_jadwal_ai"("id_pengajar", "tanggal");

-- AddForeignKey
ALTER TABLE "pengajar" ADD CONSTRAINT "pengajar_id_pengguna_fkey" FOREIGN KEY ("id_pengguna") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengajar_instrumen" ADD CONSTRAINT "pengajar_instrumen_id_pengajar_fkey" FOREIGN KEY ("id_pengajar") REFERENCES "pengajar"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pengajar_instrumen" ADD CONSTRAINT "pengajar_instrumen_id_instrumen_fkey" FOREIGN KEY ("id_instrumen") REFERENCES "instrumen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "siswa" ADD CONSTRAINT "siswa_id_wali_fkey" FOREIGN KEY ("id_wali") REFERENCES "wali"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_jadwal" ADD CONSTRAINT "slot_jadwal_id_pengajar_fkey" FOREIGN KEY ("id_pengajar") REFERENCES "pengajar"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_jadwal" ADD CONSTRAINT "slot_jadwal_id_instrumen_fkey" FOREIGN KEY ("id_instrumen") REFERENCES "instrumen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_jadwal" ADD CONSTRAINT "slot_jadwal_id_studio_fkey" FOREIGN KEY ("id_studio") REFERENCES "studio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slot_jadwal" ADD CONSTRAINT "slot_jadwal_dibuat_oleh_fkey" FOREIGN KEY ("dibuat_oleh") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendaftaran" ADD CONSTRAINT "pendaftaran_id_slot_fkey" FOREIGN KEY ("id_slot") REFERENCES "slot_jadwal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pendaftaran" ADD CONSTRAINT "pendaftaran_id_siswa_fkey" FOREIGN KEY ("id_siswa") REFERENCES "siswa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_id_pendaftaran_fkey" FOREIGN KEY ("id_pendaftaran") REFERENCES "pendaftaran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_id_slot_fkey" FOREIGN KEY ("id_slot") REFERENCES "slot_jadwal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ringkasan_jadwal_ai" ADD CONSTRAINT "ringkasan_jadwal_ai_id_pengajar_fkey" FOREIGN KEY ("id_pengajar") REFERENCES "pengajar"("id") ON DELETE CASCADE ON UPDATE CASCADE;
