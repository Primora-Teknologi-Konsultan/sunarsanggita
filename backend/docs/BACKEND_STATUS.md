# Status Backend Sunar Sanggita

Pembaruan: 4 Desember 2026 (WITA)

## Selesai dan Terverifikasi

- PostgreSQL dalam Docker dengan volume persisten.
- Prisma schema dan migration terkelola.
- Seed idempotent untuk akun dan master data demo.
- Autentikasi JWT dan pembatasan peran admin/pengajar.
- CRUD pengajar, instrumen, studio, wali, dan siswa.
- CRUD jadwal studio/visit dan validasi bentrokan pengajar.
- Kapasitas studio agregat per interval 30 menit; jadwal overlap diizinkan selama total siswa tidak melebihi kapasitas.
- Pendaftaran dengan transaksi serializable dan pembatasan kuota.
- Status hadir, tidak hadir, dan pembatalan.
- Perhitungan sisa kuota.
- Antrean konfirmasi, pengingat 24/12/6/4/2 jam, dan pembatalan.
- Riwayat perubahan jadwal mencatat pelaku, waktu, alasan, serta data lama/baru; edit tanpa perubahan tidak membuat log.
- Mock sender sebagai fallback WhatsApp.
- Sender WAHA, worker antrean otomatis, retry pesan gagal, dan webhook ber-HMAC sudah tersedia; aktivasi menunggu secret serta nama Docker network/service dari server tim.
- Automated test autentikasi, otorisasi, studio/visit, jadwal reguler/pengganti, audit, kuota agregat, pembatalan, dan notifikasi: 12/12 lulus.
- TypeScript typecheck dan production build lulus.
- Final Docker image berhasil dibangun.
- Container API dan PostgreSQL berstatus healthy.
- Smoke test root, health check, dan login dari container berhasil.
- Postman Collection dan environment lokal tersedia.
- Compose production serta panduan deployment tersedia.

## Menjalankan Lokal

```powershell
docker compose up -d --build
docker compose ps
```

Buka `http://localhost:3000/api/health`.

## Postman

Import dua file berikut:

1. `postman/Sunar_Sanggita_API.postman_collection.json`
2. `postman/Local.postman_environment.json`

Pilih environment **Sunar Sanggita Local**, lalu jalankan **Authentication > Login Admin** terlebih dahulu. Token disimpan otomatis ke environment.

## Belum Dapat Diselesaikan Tanpa Akses Eksternal

- WhatsApp Cloud API nyata: memerlukan akun Meta Developer, phone number ID, access token, dan template yang disetujui.
- Deployment VPS: memerlukan IP/domain, akun SSH, dan keputusan reverse proxy tim.
- Integrasi frontend end-to-end: menunggu branch/hasil frontend Aulia.
- Push/PR repository tim: dilakukan setelah jadwal integrasi GitHub disepakati.

## Catatan Production

- Jangan gunakan `.env` development.
- Buat `.env.production` berdasarkan `.env.production.example`.
- Ganti JWT secret, password PostgreSQL, domain frontend, dan kredensial lainnya.
- Jangan membuka port PostgreSQL ke internet.
- Jalankan backup sebelum migration yang berisiko.
