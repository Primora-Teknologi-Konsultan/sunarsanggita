-- Role baca-saja untuk dasbor analitik (dashboard/app.py, mode database).
-- Hak akses per KOLOM: role ini tidak bisa membaca nama siswa/wali, nomor WhatsApp, alamat, catatan,
-- password, atau isi pesan, sekalipun dasbor diretas. Jalankan ulang setelah query di
-- src/ssg_data.py (_DB_QUERIES) memakai kolom baru. Aman dijalankan berulang.
--
-- Contoh di VPS (password lewat variabel psql, tidak tersimpan di file):
--   docker compose exec -T postgres psql -U sunar -d sunar_sanggita -v password='<password>' \
--     < data-science/scripts/dashboard_readonly_role.sql
-- Lalu isi secret DASHBOARD_DATABASE_URL:
--   postgresql://ssg_dashboard:<password>@sunarsanggita-db:5432/sunar_sanggita

\set ON_ERROR_STOP on

SELECT 'CREATE ROLE ssg_dashboard LOGIN'
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ssg_dashboard') \gexec
ALTER ROLE ssg_dashboard WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'password';
ALTER ROLE ssg_dashboard SET default_transaction_read_only = on;

SELECT format('GRANT CONNECT ON DATABASE %I TO ssg_dashboard', current_database()) \gexec
GRANT USAGE ON SCHEMA public TO ssg_dashboard;

-- Cabut hak lama dulu agar kolom yang tidak lagi dipakai ikut tercabut.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ssg_dashboard;

GRANT SELECT (id, waktu_mulai, waktu_selesai, id_pengajar, id_instrumen, id_studio, jenis_lokasi, jenis_sesi, status)
  ON slot_jadwal TO ssg_dashboard;
GRANT SELECT (id_slot, id_siswa, jenis, status_konfirmasi) ON pendaftaran TO ssg_dashboard;
GRANT SELECT (id, id_wali, status) ON siswa TO ssg_dashboard;
GRANT SELECT (id_siswa, id_instrumen, instrumen_utama) ON siswa_instrumen TO ssg_dashboard;
GRANT SELECT (id_siswa, id_pengajar, jenis_lokasi, jenis_pendaftaran, is_active, tanggal_mulai)
  ON jadwal_reguler TO ssg_dashboard;
GRANT SELECT (id, id_pengguna, is_active) ON pengajar TO ssg_dashboard;
GRANT SELECT (id, name) ON pengguna TO ssg_dashboard;
GRANT SELECT (id, nama_instrumen) ON instrumen TO ssg_dashboard;
GRANT SELECT (id, id_cabang, is_active) ON studio TO ssg_dashboard;
GRANT SELECT (id, nama_cabang) ON cabang TO ssg_dashboard;
GRANT SELECT (id_pengajar, id_instrumen) ON pengajar_instrumen TO ssg_dashboard;
GRANT SELECT (id_pengajar, id_studio) ON pengajar_studio TO ssg_dashboard;
