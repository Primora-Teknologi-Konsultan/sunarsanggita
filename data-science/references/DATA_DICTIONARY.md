# Data Dictionary: Sunar Sanggita (DATA DUMMY)

> **Semua data di sini sintetis (dummy).** Tidak ada data pribadi asli. Pola kehadiran, konversi trial, dan okupansi **dirancang oleh tim**, bukan perilaku nyata.

- Sumber skema: `backend/prisma/schema.prisma`. Nama file = `@@map`, nama kolom = `@map`.
- Dibuat oleh: `python3 src/data/generate_dummy_data.py` (seed 42; `--no-dirt` untuk versi tanpa data kotor).
- Periode sesi: 1 Juli 2025 – 30 November 2026. Periode trial: Juli 2025 – Oktober 2026.
- Zona waktu: WITA. Waktu ditulis ISO 8601, contoh `2025-07-01T17:00:00+08:00`; tanggal `YYYY-MM-DD`.
- Boolean ditulis `True` / `False`. Nilai kosong = `NULL`.
- Tipe di bawah mengikuti skema (`uuid`, `string`, `int`, `bool`, `date`, `timestamptz`, `json`, `enum`).
- `data/raw/` berisi data kotor (lihat bagian terakhir). Penjelasan kolom berlaku untuk data yang sudah bersih.

## Catatan untuk tim backend
1. `notifikasi.jenis = FOLLOW_UP_TRIAL` **belum ada** di enum `NotificationType`; harus ditambahkan sebelum seed.
2. `jadwal_reguler` hanya menerima durasi 30/60/90/120 menit, padahal les 40 menit dipakai. Tabel itu tidak dibuat di data dummy.

Tabel yang tidak dibuat: `jadwal_reguler`, `ringkasan_jadwal_ai`.

## Relasi dan urutan seed
`pengguna`, `instrumen`, `cabang` → `studio`, `pengajar` → `pengajar_instrumen`, `pengajar_studio`, `wali` → `siswa` → `siswa_instrumen`, `slot_jadwal` → `pendaftaran`, `log_perubahan_jadwal` → `notifikasi`.

`slot_jadwal.id_slot_asal` menunjuk ke `slot_jadwal` sendiri; slot asal harus masuk lebih dulu (atau diisi setelah semua slot masuk).

## pengguna.csv
Akun admin (1) dan pengajar (9).

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| name | string | `Admin Dummy` atau `Pengajar T01` |
| username | string | `admin`, `t01`–`t09`; unik |
| email | string | `<username>@sunar.test`; unik |
| password_hash | string | Teks `DUMMY_NOT_A_HASH`, tidak bisa dipakai login |
| role | enum | `ADMIN`, `PENGAJAR` |
| is_active | bool | Selalu `True` |
| created_at, updated_at | timestamptz | Waktu dibuat/diubah |

## instrumen.csv

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| nama_instrumen | string | `Keyboard`, `Drum`, `Gitar`, `Piano`, `Vokal` |
| is_active | bool | Selalu `True` |

## cabang.csv

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| nama_cabang | string | `Soka`, `Subita`, `Kerobokan` |
| alamat | string | Alamat dummy |
| url_maps | string | Selalu kosong |
| is_active | bool | Selalu `True` |
| created_at, updated_at | timestamptz | Waktu dibuat/diubah |

## studio.csv
Satu studio per cabang.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| id_cabang | uuid | → `cabang.id` |
| nama_studio | string | `Soka`, `Subita`, `Kerobokan` |
| alamat | string | Alamat dummy |
| kapasitas_maks | int | Siswa serentak: Soka 6, Subita 4, Kerobokan 4 |
| is_active | bool | Selalu `True` |
| created_at, updated_at | timestamptz | Waktu dibuat/diubah |

## pengajar.csv

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| kode_pengajar | string | `T01`–`T09` |
| id_pengguna | uuid | → `pengguna.id` |
| no_whatsapp | string | Nomor palsu `62000` + 8 digit |
| is_active | bool | Selalu `True` |

## pengajar_instrumen.csv

| Kolom | Tipe | Keterangan |
|---|---|---|
| id_pengajar | uuid | → `pengajar.id` |
| id_instrumen | uuid | → `instrumen.id` |

## pengajar_studio.csv

| Kolom | Tipe | Keterangan |
|---|---|---|
| id_pengajar | uuid | → `pengajar.id` |
| id_studio | uuid | → `studio.id` |

## wali.csv
Wali untuk siswa anak-anak.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| nama_wali | string | `Wali S0001` (nomor mengikuti siswanya) |
| no_whatsapp | string | `62000` + 8 digit; unik |
| created_at, updated_at | timestamptz | Waktu dibuat/diubah |

## siswa.csv

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| id_wali | uuid | → `wali.id`; kosong untuk siswa dewasa |
| nama_siswa | string | `Siswa S0001` |
| nama_panggilan | string | `S0001`; opsional |
| tanggal_lahir | date | Opsional |
| alamat | string | Alamat dummy; opsional |
| catatan | string | Selalu kosong |
| no_whatsapp | string | Hanya terisi bila tanpa wali |
| status | enum | `AKTIF`, `BERHENTI`, `TIDAK_LANJUT` (selesai trial, tidak lanjut), `MENUNGGU_KEPUTUSAN` (ingin lanjut, kuota penuh) |
| created_at | timestamptz | Tanggal terdaftar |
| updated_at | timestamptz | Perubahan terakhir; untuk `BERHENTI` = tanggal berhenti |

## siswa_instrumen.csv
Setiap siswa punya satu instrumen.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id_siswa | uuid | → `siswa.id` |
| id_instrumen | uuid | → `instrumen.id` |
| instrumen_utama | bool | Selalu `True` |

## slot_jadwal.csv
Satu baris = satu sesi. Jam les 14.00–20.00, Senin–Minggu.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| waktu_mulai | timestamptz | Mulai pada menit :00 atau :30 |
| waktu_selesai | timestamptz | Durasi 30, 40, atau 60 menit; paling lambat 20.00 |
| id_pengajar | uuid | → `pengajar.id` |
| id_instrumen | uuid | → `instrumen.id` |
| jenis_lokasi | enum | `STUDIO`, `VISIT` (les ke rumah) |
| id_studio | uuid | → `studio.id`; kosong bila `VISIT` |
| alamat_kunjungan | string | Hanya terisi bila `VISIT` |
| catatan_lokasi | string | Selalu kosong |
| kapasitas | int | 1–4 untuk studio; 1 untuk `VISIT` |
| status | enum | `SELESAI`, `DIBATALKAN` (batal atau dijadwal ulang) |
| jenis_sesi | enum | `REGULER`, `PENGGANTI` (hasil reschedule), `TRIAL` |
| id_jadwal_reguler | uuid | Selalu kosong |
| id_slot_asal | uuid | → `slot_jadwal.id`; hanya untuk `PENGGANTI` |
| dibuat_oleh | uuid | → `pengguna.id` (admin) |
| created_at, updated_at | timestamptz | Waktu dibuat/diubah |

## pendaftaran.csv
Siswa pada satu sesi; unik per (`id_slot`, `id_siswa`).

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| id_slot | uuid | → `slot_jadwal.id` |
| id_siswa | uuid | → `siswa.id` |
| jenis | enum | `REGULER`, `TRIAL` |
| status_konfirmasi | enum | `DIKONFIRMASI`, `DIBATALKAN` |
| status_kehadiran | enum | `HADIR`, `TIDAK_HADIR`; `BELUM_DICATAT` bila pendaftaran atau slotnya batal |
| created_at, updated_at | timestamptz | Waktu dibuat/diubah |

## log_perubahan_jadwal.csv

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| id_slot | uuid | → `slot_jadwal.id` (slot yang batal/diganti) |
| id_pelaku | uuid | → `pengguna.id` (admin) |
| aksi | enum | `DIBATALKAN`, `PENGGANTI_DIBUAT` |
| data_lama | json | Status dan waktu sebelum perubahan |
| data_baru | json | Status baru, atau `id_slot_pengganti` dan waktu barunya |
| alasan | string | Teks dummy |
| dibuat_pada | timestamptz | Waktu perubahan |

## notifikasi.csv
Pengingat H-1 untuk siswa/wali dan follow-up trial. Tidak semua pendaftaran punya pengingat.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid | Kunci utama |
| jenis | enum | `PENGINGAT`, `FOLLOW_UP_TRIAL` (belum ada di skema) |
| penerima_tipe | enum | `WALI`, `SISWA` |
| nomor_tujuan | string | Nomor wali, atau nomor siswa bila tanpa wali |
| id_pendaftaran | uuid | → `pendaftaran.id` |
| id_slot | uuid | → `slot_jadwal.id` |
| kanal | enum | `WHATSAPP` |
| isi_pesan | string | Teks berawalan `[DUMMY]` |
| waktu_dijadwalkan | timestamptz | Pengingat: 24 jam sebelum sesi; follow-up: 24 jam sesudah trial |
| jam_offset_pengingat | int | `24` untuk pengingat; kosong untuk follow-up |
| waktu_dikirim | timestamptz | Kosong bila `GAGAL` |
| status | enum | `TERKIRIM`, `GAGAL` |
| id_pesan_eksternal | string | `dummy-<uuid>` bila terkirim |
| pesan_error | string | Terisi bila `GAGAL` |
| jumlah_percobaan | int | 1 (terkirim) atau 3 (gagal) |
| created_at, updated_at | timestamptz | Waktu dibuat/diubah |

## Definisi metrik
- **Beban pengajar:** rata-rata slot berstatus bukan `DIBATALKAN` per minggu (Senin–Minggu), seluruh periode; minggu tanpa sesi dihitung 0, minggu tepi ikut dihitung.
- **Okupansi:** pendaftaran tidak batal ÷ `slot_jadwal.kapasitas`, pada slot yang tidak batal. `VISIT` selalu 100%, jadi pisahkan dari studio.
- **Tidak hadir:** `TIDAK_HADIR` ÷ (`HADIR` + `TIDAK_HADIR`).
- **Lanjut les:** siswa trial yang punya minimal satu pendaftaran `REGULER`.
- **Dengan pengingat / follow-up:** ada notifikasi jenis tersebut berstatus `TERKIRIM`.

## Data kotor di `data/raw/` (seed 42)
Sengaja ditanam (±2%) untuk latihan wrangling. Jumlah sel dihitung sebelum baris diduplikasi, jadi hitungan di file bisa sedikit lebih besar.

| Jenis | Tabel.kolom (jumlah) | Cara memulihkan |
|---|---|---|
| Enum beda huruf/berspasi | `siswa.status` (17), `pendaftaran.status_kehadiran` (429), `pendaftaran.status_konfirmasi` (429), `slot_jadwal.jenis_sesi` (250), `notifikasi.status` (283) | Buang spasi, ubah ke huruf besar |
| Tanggal `dd/mm/YYYY HH:MM` (WITA) | `slot_jadwal.waktu_mulai` (250), `pendaftaran.created_at` (429), `notifikasi.waktu_dikirim` (263) | Parse lalu tulis ulang ISO `+08:00` |
| Nomor WA berawalan `+62` atau `0` | `wali.no_whatsapp` (12), `siswa.no_whatsapp` (5), `notifikasi.nomor_tujuan` (283) | Samakan ke awalan `62` |
| Nilai kosong | `siswa.nama_panggilan` (17), `siswa.tanggal_lahir` (17), `siswa.alamat` (17) | Kolom opsional; dibiarkan `NULL` atau ditangani saat wrangling |
| Baris duplikat persis | `siswa` (17), `wali` (12), `slot_jadwal` (250), `pendaftaran` (429), `notifikasi` (283) | Hapus duplikat |

## Dataset intent

Lihat [`data/data_dictionary.md`](../data/data_dictionary.md).
