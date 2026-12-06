# Sunar Sanggita Scheduling API

Backend MVP penjadwalan les Sunar Sanggita. Schema database mengikuti rancangan final pada `Database_sunar sanggita.docx`, dengan koreksi constraint dan penamaan.

## Menjalankan proyek

1. Salin `.env.example` menjadi `.env`.
2. Aktifkan Docker Desktop.
3. Jalankan PostgreSQL: `docker compose up -d postgres`.
4. Jalankan migrasi: `npm run prisma:migrate -- --name init`.
5. Tambahkan data dummy: `npm run db:seed`.
6. Jalankan API: `npm run dev`.

Login data dummy:

- Admin: username `admin` / password `DemoPassword123!`
- Pengajar: ID `PGJ-DEMO` / PIN `123456`

Kedua peran memakai endpoint login yang sama dengan payload berbeda. Frontend membaca nilai `role` dari respons untuk mengarahkan admin atau pengajar.

Ganti seluruh password dan `JWT_SECRET` sebelum deployment produksi.

Health check: `GET http://localhost:3000/api/health`.

Kontrak request/response lengkap tersedia di [`API_CONTRACT.md`](API_CONTRACT.md).

Status verifikasi backend tersedia di [`docs/BACKEND_STATUS.md`](docs/BACKEND_STATUS.md), sedangkan panduan VPS tersedia di [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

Postman Collection:

- `postman/Sunar_Sanggita_API.postman_collection.json`
- `postman/Local.postman_environment.json`

## Pengujian

Pastikan PostgreSQL berjalan dan seed sudah diterapkan, lalu jalankan:

```bash
npm test
npm run typecheck
npm run build
```

## Menjalankan seluruh layanan dengan Docker

```bash
docker compose up -d --build
```

## Integrasi WAHA

Isi konfigurasi berikut melalui `.env`/secret deployment, jangan commit nilai aslinya:

```env
WAHA_BASE_URL=http://nama-service-waha:3000
WAHA_API_KEY=session-api-key-send-only
WAHA_SESSION=default
WAHA_WEBHOOK_HMAC_KEY=random-secret-yang-sama-dengan-konfigurasi-waha
```

Backend dan WAHA harus bergabung pada Docker network yang sama. Gunakan hostname service/container WAHA untuk `WAHA_BASE_URL`, bukan `localhost` dan bukan URL Swagger publik. Arahkan webhook WAHA ke `http://nama-service-backend:3000/api/webhooks/waha` dengan event minimal `message.ack` dan HMAC key yang sama. Worker memproses antrean setiap menit; endpoint `POST /api/notifications/process` tersedia untuk proses manual.

WAHA merupakan klien WhatsApp tidak resmi dan tetap memiliki risiko pemblokiran akun. Gunakan nomor khusus, session key dengan izin kirim minimum, dan hindari pengiriman massal.

Service API menjalankan migration otomatis sebelum server dimulai. Gunakan `docker compose logs -f api` untuk melihat log dan `docker compose down` untuk menghentikan layanan tanpa menghapus volume database.

## Endpoint master data

Setiap resource berikut menyediakan `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, dan `DELETE /:id`:

| Resource | Endpoint dasar | Catatan |
| --- | --- | --- |
| Pengajar | `/api/teachers` | Pembuatan akun, hash password, dan relasi instrumen dilakukan otomatis |
| Instrumen | `/api/instruments` | Tidak dapat dihapus jika sudah digunakan jadwal |
| Studio | `/api/studios` | Tidak dapat dihapus jika sudah digunakan jadwal; dapat dinonaktifkan |
| Wali | `/api/guardians` | Detail wali menyertakan daftar siswa |
| Siswa | `/api/students` | Tidak dapat dihapus jika memiliki riwayat; ubah menjadi `NONAKTIF` |

Nomor WhatsApp menggunakan format internasional tanpa tanda `+`, misalnya `6281234567890`.

## Struktur database

Tabel utama:

- `pengguna`, `pengajar`, `instrumen`, dan `pengajar_instrumen`
- `studio`, `wali`, dan `siswa`
- `slot_jadwal` dan `pendaftaran`
- `notifikasi`
- `ringkasan_jadwal_ai` sebagai fitur tambahan

Semua primary key menggunakan UUID. Nama tabel dan kolom database menggunakan bahasa Indonesia, sedangkan nama model pada kode menggunakan bahasa Inggris agar konsisten dengan TypeScript.

## Endpoint jadwal

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| GET | `/api/schedules` | Daftar/filter jadwal |
| GET | `/api/schedules/:id` | Detail jadwal dan murid |
| GET | `/api/schedules/:id/history` | Riwayat perubahan jadwal dan pelakunya |
| POST | `/api/schedules` | Membuat jadwal |
| POST | `/api/schedules/with-enrollment` | Membuat jadwal dan mendaftarkan satu siswa secara atomik |
| GET | `/api/schedules/recurring` | Daftar pola jadwal reguler |
| POST | `/api/schedules/recurring-with-enrollment` | Membuat pola dan sesi mingguan siswa |
| POST | `/api/schedules/:id/replacement` | Membuat sesi pengganti dari sesi asal |
| PATCH | `/api/schedules/:id` | Memperbarui/status jadwal |
| DELETE | `/api/schedules/:id` | Menghapus jadwal tanpa pendaftaran |
| POST | `/api/schedules/:id/enrollments` | Mendaftarkan murid |

Filter yang tersedia: `teacherId`, `studioId`, `from`, dan `to`.

Contoh membuat jadwal studio:

```json
{
  "startsAt": "2026-12-02T09:00:00+07:00",
  "endsAt": "2026-12-02T10:00:00+07:00",
  "teacherId": "uuid-pengajar",
  "instrumentId": "uuid-instrumen",
  "locationType": "STUDIO",
  "studioId": "uuid-studio",
  "visitAddress": null,
  "capacity": 6
}
```

Contoh pendaftaran:

```json
{
  "studentId": "uuid-siswa",
  "type": "REGULER"
}
```

## Aturan bisnis yang diterapkan

- Kapasitas harus positif dan tidak boleh melebihi kapasitas studio.
- Jadwal studio wajib menggunakan studio aktif; jadwal visit menggunakan alamat kunjungan dan tidak memengaruhi kapasitas studio.
- Waktu berada pada interval 30 menit. Durasi yang diizinkan mengikuti konfigurasi backend.
- Beberapa jadwal boleh overlap di studio yang sama selama total siswa pada setiap interval tidak melebihi kapasitas studio.
- Pengajar hanya dapat mengajar instrumen yang terdaftar padanya.
- Jadwal pengajar dan pemakaian studio tidak boleh bertabrakan.
- Satu siswa hanya dapat terdaftar sekali pada satu slot.
- Pendaftaran ditolak ketika kuota penuh atau jadwal tidak berstatus `DIBUKA`.
- Jadwal yang sudah memiliki pendaftaran tidak dapat dihapus; gunakan status `DIBATALKAN`.
- Pengingat mengikuti offset yang dikonfigurasi dan dilindungi dari duplikasi.
- Proses pendaftaran menggunakan transaksi serializable untuk mencegah kelebihan kuota akibat request bersamaan.
- Data pribadi asli tidak digunakan pada seed; seluruh data seed merupakan data dummy.

### Konfigurasi jadwal dan notifikasi

| Variabel | Default | Nilai yang diterima |
| --- | --- | --- |
| `LESSON_DURATIONS_MINUTES` | `30,60,90,120` | Daftar durasi unik dalam kelipatan positif 30 menit |
| `REMINDER_OFFSETS_HOURS` | `24,12,6,4,2` | Daftar jumlah jam unik dan positif sebelum sesi |
| `NOTIFICATION_CHANNEL` | `IN_APP` | `IN_APP` atau `WHATSAPP` untuk kolom kanal notifikasi baru |

Isi daftar dengan pemisah koma di `.env` lokal atau `.env.production` untuk Compose production. Perubahan berlaku saat API dijalankan ulang. Worker pengiriman WhatsApp tetap diaktifkan melalui konfigurasi WAHA.

### Data untuk klasifikasi pesan wali

Sumber ringkasan jadwal mendukung `GEMINI`. Tabel `pesan_wali` menyediakan penyimpanan untuk teks pesan masuk, waktu terima, wali yang terkait, serta label, model, dan waktu klasifikasi. Kombinasi sesi WAHA dan ID pesan eksternal unik agar pesan yang sama dapat dikenali saat dikirim ulang. Integrasi yang membaca pesan masuk dan menjalankan klasifikasi masih perlu disambungkan dengan layanan AI tim.
