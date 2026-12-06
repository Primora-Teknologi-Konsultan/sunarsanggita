# Kontrak API Sunar Sanggita

Base URL development: `http://localhost:3000/api`

Semua endpoint selain health check dan login memerlukan header:

```http
Authorization: Bearer <accessToken>
Content-Type: application/json
```

## Autentikasi

### Login

`POST /auth/login`

```json
{
  "username": "admin",
  "password": "DemoPassword123!"
}
```

Pengajar memakai payload terpisah:

```json
{
  "teacherCode": "PGJ-DEMO",
  "pin": "123456"
}
```

Respons berisi `accessToken`, `tokenType`, dan profil pengguna. Frontend tidak boleh menyimpan password. Untuk MVP, token dapat disimpan di memori aplikasi; hindari localStorage untuk deployment produksi jika autentikasi berbasis cookie tersedia.

Gunakan `data.user.role` (`ADMIN` atau `PENGAJAR`) dari respons untuk menentukan halaman tujuan. PIN awal pengajar hanya dikembalikan satu kali ketika admin membuat akun pengajar.

### Profil aktif

`GET /auth/me`

## Hak akses

| Operasi | Admin | Pengajar |
| --- | --- | --- |
| Melihat master data | Ya | Ya |
| Mengubah master data | Ya | Tidak |
| Membuat/mengubah jadwal | Ya | Tidak |
| Melihat jadwal | Semua | Milik sendiri |
| Mendaftarkan siswa | Ya | Tidak |
| Mengubah kehadiran | Ya | Hanya jadwal sendiri |
| Memproses notifikasi | Ya | Tidak |

## Master data

Resource: `/teachers`, `/instruments`, `/studios`, `/guardians`, `/students`.

Masing-masing mendukung `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, dan `DELETE /:id`. Operasi tulis hanya untuk admin.

Admin dapat mengubah status siswa lewat `PATCH /students/:id`, misalnya dengan payload
`{"status":"CUTI","statusReason":"Cuti sementara"}`. `statusReason` opsional dan hanya boleh dikirim bersama `status`.
Riwayat perubahan status dapat dibaca lewat `GET /students/:id/status-history`. Setiap entri berisi
`previousStatus`, `newStatus`, `reason`, `createdAt`, dan `actor` (ID dan nama admin).
Status yang sama tidak menambah entri. Siswa yang sudah memiliki riwayat dapat dinonaktifkan dengan status `NONAKTIF`.

Siswa boleh dibuat tanpa wali dengan meneruskan nomor `whatsapp` miliknya dan mengosongkan `guardianId`.
Untuk melepas wali saat mengedit, kirim `guardianId: null` dan isi `whatsapp` jika siswa belum punya nomor sendiri.
Notifikasi untuk siswa tanpa wali memakai nomor siswa dan kategori penerima `SISWA`.

Contoh membuat studio:

```json
{
  "name": "Studio Utama",
  "address": "Jl. Contoh Nomor 10, Denpasar",
  "maxCapacity": 6
}
```

Contoh membuat pengajar:

```json
{
  "name": "Nama Pengajar",
  "email": "pengajar@example.com",
  "password": "minimal-8-karakter",
  "whatsapp": "6281234567890",
  "instrumentIds": ["uuid-instrumen"]
}
```

## Jadwal dan pendaftaran

### Pola jadwal reguler

- `GET /schedules/recurring`
- `POST /schedules/recurring-with-enrollment`

```json
{
  "studentId": "uuid-siswa",
  "teacherId": "uuid-pengajar",
  "firstDate": "2026-12-07",
  "untilDate": "2027-03-29",
  "startTime": "14:00",
  "durationMinutes": 60,
  "locationType": "STUDIO",
  "studioId": "uuid-studio",
  "capacity": 1,
  "enrollmentType": "REGULER"
}
```

Instrumen otomatis mengikuti instrumen utama siswa jika `instrumentId` tidak dikirim. Backend membuat sesi konkret setiap tujuh hari dan membatalkan seluruh proses jika salah satu sesi bentrok.

### Sesi pengganti

`POST /schedules/:id/replacement`

```json
{
  "startsAt": "2026-12-09T14:00:00+08:00",
  "endsAt": "2026-12-09T15:00:00+08:00",
  "reason": "Siswa berhalangan hadir pada jadwal semula"
}
```

Pendaftaran aktif dipindahkan ke sesi berjenis `PENGGANTI`, sesi asal dibatalkan, dan pengingat lama dihapus.

- `GET /schedules` — mendukung filter `teacherId`, `studioId`, `from`, dan `to`.
- `GET /schedules/:id`
- `POST /schedules`
- `PATCH /schedules/:id`
- `GET /schedules/:id/history` — riwayat pelaku, waktu, alasan, serta data lama/baru.
- `DELETE /schedules/:id`
- `POST /schedules/:id/enrollments`

Respons jadwal memuat `remainingCapacity`.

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

Untuk jadwal kunjungan gunakan `locationType: "VISIT"`, `studioId: null`, dan isi `visitAddress`.

Waktu mulai/selesai wajib berada pada kelipatan 30 menit. Durasi baru mengikuti `LESSON_DURATIONS_MINUTES` (default 30, 60, 90, atau 120 menit). Saat mengedit jadwal, durasi yang sudah tersimpan tetap dapat digunakan. `PATCH` dapat menyertakan `reason`. Permintaan tanpa perubahan nyata tidak membuat log atau notifikasi baru.

### Kapasitas studio per interval

`GET /capacity/studios?date=2026-12-15&startTime=09:00`

Respons berisi `used`, `capacity`, `remaining`, dan `isFull` untuk setiap studio pada interval 30 menit. Kapasitas terpakai merupakan total siswa aktif pada seluruh jadwal studio yang overlap. Jadwal visit tidak dihitung.

Pendaftaran:

```json
{
  "studentId": "uuid-siswa",
  "type": "REGULER"
}
```

## Konfirmasi, pembatalan, dan kehadiran

- `GET /enrollments/:id`
- `PATCH /enrollments/:id/confirmation` (admin)
- `PATCH /enrollments/:id/attendance` (admin atau pengajar pemilik jadwal)

```json
{
  "confirmationStatus": "DIKONFIRMASI"
}
```

Nilai konfirmasi: `MENUNGGU`, `DIKONFIRMASI`, atau `DIBATALKAN`.

```json
{
  "attendanceStatus": "HADIR"
}
```

Nilai kehadiran: `BELUM_DICATAT`, `HADIR`, atau `TIDAK_HADIR`.

## Notifikasi

- `GET /notifications?status=TERJADWAL`
- `GET /notifications?type=PENGINGAT&recipient=PENGAJAR`
- `GET /notifications?type=KONFIRMASI&from=2035-06-01T00:00:00.000Z&to=2035-06-30T23:59:59.999Z&search=Dimas`
- `POST /notifications/process-mock`
- `POST /notifications/process` — memproses antrean jatuh tempo melalui WAHA.
- `POST /notifications/:id/retry` — menjadwalkan ulang notifikasi berstatus `GAGAL`.
- `POST /webhooks/waha` — menerima event WAHA dengan HMAC SHA-512 (endpoint publik, signature wajib).

Filter daftar: `status`, `type`, `recipient`, `from`, `to`, dan `search` (nama siswa). Respons daftar juga memiliki `meta.summary` berisi jumlah per status untuk kartu Terjadwal/Terkirim/Gagal.

Pendaftaran otomatis membuat konfirmasi dan pengingat untuk wali atau siswa serta pengajar. Offset mengikuti `REMINDER_OFFSETS_HOURS` (default 24, 12, 6, 4, dan 2 jam sebelum sesi). Pembatalan pendaftaran juga memberi tahu keduanya. Perubahan waktu jadwal menghapus pengingat lama yang belum dikirim dan membuat ulang pengingat berdasarkan waktu terbaru dan konfigurasi aktif. Unique index per sesi, pendaftaran, penerima, dan offset mencegah pengingat ganda. `NOTIFICATION_CHANNEL` menetapkan nilai `channel` pada notifikasi baru. Worker WAHA tetap memproses antrean setiap menit jika WAHA dikonfigurasi, termasuk baris lama berlabel `IN_APP`. Kegagalan disimpan sebagai `GAGAL` beserta pesan error. `process-mock` hanya digunakan untuk pengujian lokal.

Pemetaan frontend:

- halaman **Pengingat**: `type=PENGINGAT`;
- halaman **Konfirmasi Jadwal**: `type=KONFIRMASI`, `PERUBAHAN_JADWAL`, atau `PEMBATALAN` sesuai tab;
- label **Menunggu** di UI memakai status API `TERJADWAL`.

## Format respons dan error

Sukses:

```json
{ "success": true, "data": {} }
```

Error:

```json
{ "success": false, "message": "Penjelasan error", "details": [] }
```

Kode utama: `400` input salah, `401` belum login, `403` tidak berizin, `404` tidak ditemukan, `409` konflik bisnis, dan `500` kesalahan server.
