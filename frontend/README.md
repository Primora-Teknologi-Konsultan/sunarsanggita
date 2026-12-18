# Sunar Sanggita Music — A26-CS143

Frontend proyek Capstone Asah 2026 untuk membantu Sunar Sanggita Melodi Nusantara mengelola les musik dalam satu sistem. Aplikasi menyediakan pengelolaan data dan jadwal bagi Admin, serta akses jadwal yang sederhana bagi Pengajar, termasuk pengguna dengan disabilitas netra dan low vision.

## Tech stack

| Kebutuhan | Teknologi |
| --- | --- |
| Antarmuka | React 19, JavaScript/JSX, Vite 8 |
| Styling dan komponen | Tailwind CSS v4, shadcn/ui berbasis Radix UI, CSS komponen |
| Navigasi dan HTTP | React Router DOM 7, Axios |
| Ikon dan notifikasi UI | Lucide React, Sonner |
| Tipografi | Plus Jakarta Sans lokal (WOFF2, `font-display: swap`) |
| Ringkasan suara | Web Speech API (`SpeechSynthesis`), bahasa Indonesia |
| Pemeriksaan | ESLint, pengujian Node.js dan fixture browser melalui Chrome DevTools Protocol |

Versi dependensi dikunci melalui [package-lock.json](package-lock.json).

## Fitur dan alur sistem

### Admin

1. Masuk menggunakan username dan password; pilihan **Ingat saya** hanya menyimpan username.
2. Pantau jadwal hari ini dan mendatang, jumlah siswa unik hari ini, kalender, status pengiriman pesan, pengingat, dan kapasitas fisik Studio melalui Dashboard.
3. Kelola daftar, tambah, detail, dan edit Studio, Pengajar, serta Siswa. Form Pengajar mendukung beberapa instrumen dan studio; form Siswa mengelola kontak sendiri atau relasi Wali tanpa halaman Wali terpisah.
4. Setelah menambah Pengajar, terima Kode Pengajar dan PIN awal dalam dialog khusus. Kredensial dapat disalin dan harus diberikan secara aman sebelum dialog ditutup; PIN tidak ditampilkan pada daftar maupun detail Pengajar.
5. Lihat riwayat konfirmasi, perubahan jadwal, dan pengingat dari API: cari nama siswa, filter jenis/status/penerima dan periode, serta bedakan kanal pesan dengan jawaban siswa.
6. Buat jadwal satu kali atau berulang mingguan, di Studio atau lokasi Visit. Instrumen utama mengikuti siswa, pilihan Pengajar dan Studio mengikuti relasi aktual, serta jam selesai dihitung otomatis.
7. Kelola sesi bersama: tambah siswa melalui Detail Jadwal, edit sesi untuk seluruh peserta, pindahkan satu siswa ke sesi lain, atau batalkan seluruh sesi dengan alasan. Edit dan pembatalan pertemuan berulang hanya memengaruhi pertemuan yang dipilih.
8. Telusuri peserta aktif, Riwayat Peserta, dan Riwayat Perubahan Jadwal. Pencarian, filter, pemilihan tanggal, tab hari, dan pagination membantu menemukan sesi.

### Pengajar

1. Masuk menggunakan Kode Pengajar dan PIN enam digit yang diberikan Admin.
2. Lihat identitas akun, jumlah sesi hari ini, jadwal hari ini dan mendatang, peserta, instrumen, waktu, serta lokasi Studio/Visit beserta catatannya.
3. Tekan **Dengarkan Ringkasan** untuk mendengar seluruh jadwal hari ini; pembacaan hanya tersedia setelah data hari ini lengkap dan dapat dihentikan kapan saja.
4. Keluar untuk mengakhiri sesi. Pembacaan suara berhenti saat keluar, meninggalkan halaman, atau data ringkasan berubah.

Akses halaman dibatasi menurut role. Dashboard Pengajar menggunakan identitas akun dan hanya menerima jadwal miliknya; otorisasi akhir tetap menjadi tanggung jawab backend. Modul berbasis API tidak menggunakan data simulasi sebagai cadangan saat request gagal.

## Aksesibilitas

- Bahasa dokumen Indonesia, judul halaman, landmark semantik, hierarki heading, dan skip link.
- Label input terhubung, radio group role, petunjuk dan validasi melalui `aria-describedby`/`aria-invalid`, serta status loading/error yang dapat diumumkan teknologi bantu.
- Navigasi keyboard, fokus terlihat, pengelolaan fokus setelah navigasi/login/logout, focus trap dan pemulihan fokus modal.
- Date picker, Select/Combobox, dan multi-select yang mendukung keyboard; field kondisional tersembunyi tidak ikut menerima fokus.
- Tata letak responsif, area kontrol sentuh yang nyaman, status berbentuk teks, dan dukungan `prefers-reduced-motion`.
- Dashboard Pengajar mempertahankan fokus refresh saat memuat, memakai nama kontrol sesuai bagian, heading kartu berkonteks, dan safe-area tanpa penjumlahan padding. Daftar voice dipantau melalui voiceschanged; suara Indonesia diprioritaskan, dengan informasi saat belum tersedia.
- Ringkasan suara tidak diputar otomatis dan tidak menggantikan screen reader. Semua informasi tetap tersedia sebagai teks; ketersediaan suara Indonesia mengikuti browser/perangkat.

WCAG 2.2 Level AA menjadi acuan, bukan klaim sertifikasi. Pengujian keyboard dan accessibility tree browser tersedia; verifikasi menyeluruh TalkBack, NVDA/VoiceOver, sentuhan, keyboard virtual, zoom native, dan lintas browser masih diperlukan.

## Struktur folder

```text
frontend/
├── config/               # Resolusi URL API untuk konfigurasi Vite
├── public/               # Aset publik
├── src/
│   ├── assets/           # Gambar, font lokal, dan lisensi font
│   ├── components/
│   │   ├── admin/        # Dashboard, data master, dan form jadwal
│   │   ├── common/       # Input bersama, loading, dan skeleton
│   │   ├── teacher/      # Card jadwal Pengajar
│   │   └── ui/           # Button, Dialog, date picker, Select, toast
│   ├── contexts/         # State bersama halaman yang belum memakai API
│   ├── data/             # Data simulasi terpisah dari modul API
│   ├── hooks/            # Sesi, resource API, kapasitas, dan speech
│   ├── layouts/          # Layout dan navigasi Admin
│   ├── lib/              # Helper komponen, termasuk cn()
│   ├── pages/            # Login, admin/, dan pengajar/
│   ├── routes/           # Routing dan pembatasan akses berdasarkan role
│   ├── services/         # Axios, adapter data, dan operasi per domain
│   ├── utils/            # WITA, validasi, filter, dan ringkasan
│   ├── App.jsx           # Komposisi aplikasi dan sesi
│   ├── main.jsx          # Entry point
│   └── index.css         # Tailwind, font, dan token tema global
├── tests/                # Suite service, adapter, dan UI
│   └── browser/          # Fixture browser dan helper CDP
├── .env.example          # Contoh konfigurasi publik
├── components.json       # Konfigurasi shadcn/ui JSX
├── jsconfig.json         # Alias editor
└── vite.config.js        # React, Tailwind, dan alias build
```

Alias `@/` menunjuk ke `src/` melalui Vite dan `jsconfig.json`. Tailwind v4 memakai plugin `@tailwindcss/vite` dan import di `src/index.css`, tanpa konfigurasi Tailwind/PostCSS terpisah pada setup ini. `components.json` menetapkan `tsx: false` dan `rsc: false` agar komponen shadcn/ui menggunakan JSX. Gunakan komponen existing; penambahan komponen sesuai kebutuhan dapat melalui `npx shadcn@latest add button`.

## Instalasi dan environment

Prasyarat: Node.js **22.12 atau lebih baru** beserta npm, dan backend development yang sudah dikonfigurasi sesuai panduan backend tim. Jalankan perintah berikut dari root repository:

```sh
cd frontend
npm ci
cp .env.example .env.local
```

Di PowerShell, gunakan `Copy-Item .env.example .env.local` sebagai pengganti `cp`. Salin hanya jika `.env.local` belum ada agar konfigurasi pribadi tidak tertimpa.

Isi konfigurasi frontend:

```dotenv
VITE_API_BASE_URL=http://localhost:3000/api
```

Development memakai nilai di atas atau default yang sama jika belum dikonfigurasi. Production build selalu memakai alamat relatif `/api` pada domain aplikasi; alamat API dari file `.env*` (termasuk `.env.local` development) tidak digunakan saat build. Override melalui environment proses atau Docker build argument `VITE_API_BASE_URL=/api` tetap didukung. Nilai production lain ditolak agar URL localhost atau alamat tanpa prefix tidak masuk bundle. Aturan terpusat berada di [config/api.js](config/api.js) dan `vite.config.js`; endpoint service tidak perlu ditambah prefix.

Backend harus mengizinkan origin frontend `http://localhost:5173` melalui CORS; pada konfigurasi backend lokal, sesuaikan `FRONTEND_URL`. Periksa kesehatan lokal dengan `http://localhost:3000/api/health`. Database, migration, akun development, dan secret backend dikelola terpisah; README ini tidak memuat kredensial.

Variabel `VITE_*` tersedia di browser. Jangan mengisinya dengan token, password, PIN, API key, atau kredensial database. `.env.local`, `node_modules/`, dan `dist/` diabaikan Git. Restart Vite setelah mengubah environment.

### Menjalankan aplikasi

```sh
npm run dev
```

Buka `http://localhost:5173/login`; jalankan backend pada terminal terpisah. Jika port dipakai aplikasi lain, sesuaikan origin CORS, bukan mengarahkan pengujian ke layanan production.

| Perintah | Kegunaan |
| --- | --- |
| `npm ci` | Instalasi sesuai lockfile |
| `npm install` | Instalasi saat sengaja memperbarui dependensi; periksa perubahan lockfile |
| `npm run dev` | Server development Vite |
| `npm run lint` | Pemeriksaan ESLint |
| `npm run build` | Build ke `dist/` |
| `npm run preview` | Pratinjau hasil build lokal |

Jika PowerShell memblokir `npm.ps1`, gunakan `npm.cmd`, misalnya `npm.cmd run dev`, tanpa mengubah execution policy global.

### Autentikasi dan sesi

[services/api.js](src/services/api.js) menyediakan Axios dengan timeout 15 detik dan Bearer token dalam memori yang dipulihkan dari sessionStorage setelah reload. [services/auth.js](src/services/auth.js) memakai `POST /auth/login`, lalu memverifikasi identitas melalui `GET /auth/me`; role `ADMIN` dan `PENGAJAR` dinormalisasi untuk routing.

Hanya access token disimpan pada sessionStorage untuk mempertahankan sesi dan URL saat reload. Password dan PIN tidak disimpan. Saat dibuka ulang, aplikasi memverifikasi sesi melalui GET /auth/me. Logout, masa berlaku JWT, dan respons 401 yang relevan membersihkan token. Tidak ada fallback login lokal. PIN awal Pengajar hanya disimpan sementara selama dialog kredensial terbuka dan dibersihkan saat ditutup atau logout.

## Catatan teknis dan batasan MVP

Endpoint di bawah relatif terhadap `VITE_API_BASE_URL`.

- **Identitas dan peserta:** `scheduleId`, `enrollmentId`, dan ID seri berulang berbeda. Tabel memakai satu baris per peserta aktif; sesi tanpa peserta tetap terlihat. Sesi dibatalkan tetap dapat ditelusuri tanpa dihitung sebagai sesi aktif. Kontrak saat ini menganggap pendaftaran dengan `confirmationStatus: DIBATALKAN` tidak aktif. Pembatalan sesi tidak mengubah nilai konfirmasi historis peserta; detail dan riwayat mempertahankan nilai asli.
- **Statistik dan periode:** sesi dihitung berdasarkan ID slot unik, bukan jumlah peserta. Dashboard Admin menghitung sesi hari ini/mendatang yang tidak dibatalkan dan siswa unik dari peserta aktif hari ini. Statistik halaman Jadwal mengikuti periode/filter yang dimuat. Data gagal atau belum lengkap tidak ditampilkan sebagai nol atau total pasti.
- **WITA:** gunakan [scheduleDates.js](src/utils/scheduleDates.js) dengan `Asia/Makassar`; nilai tanggal internal `YYYY-MM-DD`, tampilan date picker `DD/MM/YYYY`, waktu request ber-offset `+08:00`. Durasi saat ini 30/60/90/120 menit, interval 30 menit, dikonfigurasi di [scheduleCreation.js](src/services/scheduleCreation.js). Belum ada endpoint konfigurasi durasi; jam operasional resmi masih perlu konfirmasi.
- **Kapasitas:** kapasitas sesi berbeda dari kapasitas fisik Studio. Preview Tambah/Edit memeriksa seluruh interval dan tanggal terkait; Edit menyertakan `excludeScheduleId`. Saat membuat sesi Studio, pilihan kapasitas dibatasi sisa minimum sepanjang pemeriksaan sebagai kebijakan frontend konservatif sementara, bukan reservasi tempat. Kapasitas Dashboard/Detail berlaku pada interval 30 menit yang tercantum, bukan seluruh hari. Visit tidak meminta kapasitas fisik. Backend memvalidasi ulang bentrok dan kapasitas saat menyimpan.
- **Pembacaan data:** [scheduleReader.js](src/services/scheduleReader.js) memakai deduplikasi, cancellation, concurrency maksimal tiga, cache memori 128 entri/60 detik, dan invalidasi setelah perubahan. Daftar jadwal belum memuat peserta lengkap sehingga memerlukan detail per slot; pembacaan otomatis dibatasi 60 detail. Dashboard Pengajar memuat hingga 60 detail hari ini dan delapan mendatang per batch, dengan pilihan memuat lebih banyak. Data parsial ditandai.
- **Satu kali dan berulang:** `POST /schedules/with-enrollment` membuat sesi dan satu peserta awal secara atomik; peserta tambahan memakai `POST /schedules/:id/enrollments`. `POST /schedules/recurring-with-enrollment` menerima satu siswa awal, mengulang tujuh harian sampai tanggal akhir inklusif, maksimal 366 hari/53 pertemuan. Seri memakai transaksi per pertemuan dan cleanup kompensasi, bukan transaksi global. Siswa tambahan dikelola per pertemuan. Preview terpanjang dapat membutuhkan 212 GET kapasitas sebelum cache; belum ada preview batch.
- **Edit, pindah, batal:** Edit memakai `PATCH /schedules/:id`, hanya untuk sesi aktif yang belum dimulai; instrumen dan peserta bersifat read-only. Alasan Edit opsional 3–500 karakter. Pemindahan satu peserta memakai `POST /enrollments/:id/transfer` dengan `targetScheduleId` dan alasan wajib 1–1.000 karakter, bukan rangkaian cancel/create. ID pendaftaran tujuan mengikuti response, termasuk jika backend mengaktifkan kembali pendaftaran lama. Pembatalan seluruh sesi memakai PATCH status `DIBATALKAN` dan alasan wajib 3–500 karakter, tanpa hard delete.
- **Keamanan penyimpanan:** submit ganda dicegah dan form yang tidak berubah tidak mengirim PATCH. Mutation tidak diulang otomatis. Timeout, kegagalan jaringan, atau hasil tidak pasti meminta pemeriksaan ulang melalui GET; tidak ada rollback/delete otomatis. Preflight versi/daftar peserta bukan optimistic locking atomik. Backend belum menyediakan idempotency key/If-Match; lock frontend berada di memori dan hilang saat reload.
- **Siswa dan Wali:** kontak dinormalisasi sebagai string `62…`. Wali existing dipilih secara eksplisit, tanpa mengubah kontak bersama. Pembuatan Wali lalu Siswa memakai dua request; UUID Wali yang berhasil dibuat dipertahankan jika simpan Siswa gagal. Instrumen tambahan pada data existing tidak dihapus ketika field lain diedit.
- **Studio dan katalog:** Cabang hanya untuk relasi internal. Tambah Studio menggunakan cabang otomatis hanya jika tepat satu cabang aktif; nol/beberapa cabang membatasi penyimpanan Tambah sampai aturan disepakati. Edit mempertahankan relasi dan status yang tidak diubah.
- **Notifikasi:** Dashboard Admin membaca `GET /notifications` berdasarkan `scheduledAt` hari ini WITA dan `meta.summary`, bukan panjang daftar. Daftar dibatasi 100 record paling awal sehingga bukan riwayat terbaru global. Status pengiriman pesan berbeda dari jawaban konfirmasi peserta. Frontend tidak memproses antrean atau mengirim WhatsApp.
- **Riwayat konfirmasi:** halaman membaca KONFIRMASI dan PERUBAHAN_JADWAL melalui GET /notifications. Ringkasan memakai meta.summary untuk semua status pada pencarian/periode/penerima terpilih; filter status hanya menyaring daftar. Batas 100 baris per jenis membuat pagination hanya mencakup data dimuat, bukan seluruh database; persempit periode/search untuk pesan lainnya. Periode memakai scheduledAt WITA. Kanal WHATSAPP/IN_APP/EMAIL adalah metadata, bukan bukti persetujuan atau transport aktual; worker backend dapat memproses IN_APP melalui WAHA jika dikonfigurasi, sehingga kanal bukan pengaman pengiriman. Filter SISWA belum diterima validator backend; semua penerima tetap dapat dibaca tanpa filter. Nama Pengajar diambil sekali dari katalog karena join notifikasi tidak memuat user; kegagalan nama tidak diganti data dummy. Sesi dibatalkan dan pendaftaran nonaktif tidak menyembunyikan pesan historis; relasi menampilkan data terkini, bukan snapshot immutable. Halaman ini tidak memanggil retry/process/worker notifikasi. Halaman Pengingat membaca PENGINGAT melalui reader dan komponen tabel yang sama.
- **Pengingat:** GET /notifications?type=PENGINGAT menggunakan scheduledAt/sentAt aktual, tanpa perhitungan H-1 di frontend. Filter Hari Ini, Besok, 7 Hari ke Depan, Bulan Ini dan tanggal khusus memakai batas WITA untuk waktu pengingat, bukan tanggal les. Statistik meta.summary mencakup semua status pada periode/pencarian/penerima; pagination hanya atas maksimal 100 baris dimuat. Ringkasan Terjadwal & Diproses menampilkan rincian keduanya. Refresh dan retry hanya GET; tidak ada pemrosesan, pengiriman, penjadwalan ulang atau pembersihan antrean dari halaman ini. Kanal dan data penerima mengikuti batasan notifikasi di atas.
- **Pembatalan individual:** aksi ini tidak tersedia pada MVP karena alasan, history, dan pembersihan pengingat belum didukung lengkap. Pembatalan seluruh sesi membersihkan pengingat terjadwal, tetapi sebagian pesan konfirmasi/perubahan lama dapat tersisa; penanganan antrean perlu ditinjau sebelum pengiriman diaktifkan.

## Pengujian

Tersedia 20 suite `tests/*.test.mjs` yang memakai assertion Node.js dan mock adapter. Jalankan dari folder `frontend/`.

PowerShell:

```powershell
Get-ChildItem tests -Filter *.test.mjs | Sort-Object Name | ForEach-Object {
  node $_.FullName
  if ($LASTEXITCODE -ne 0) { throw "Pengujian gagal: $($_.Name)" }
}
npm run lint
npm run build
git diff --check
```

Bash, untuk suite yang sama:

```sh
for test in tests/*.test.mjs; do node "$test" || exit 1; done
```

Suite mencakup autentikasi, master data, jadwal, recurring, kapasitas, sesi bersama, edit, transfer, pembatalan, dashboard, serta struktur UI dan microcopy. Tidak ada script `npm test` pada `package.json`.

### Fixture browser

Sepuluh fixture berada di [tests/browser/](tests/browser/). Gunakan sesi Vite khusus pengujian pada `http://localhost:5173` dan profil Chromium/Edge terisolasi pada port debugging 9234. Jangan menjalankan server kedua pada port yang sedang dipakai.

Pada terminal Vite pengujian PowerShell, atur environment terminal tanpa mengubah `.env.local`:

```powershell
$env:VITE_API_BASE_URL = 'https://sunar-fixture.invalid/api'
npm run dev -- --host localhost --port 5173 --strictPort
```

Pada terminal pengujian terpisah, contoh Edge di Windows:

```powershell
$profile = Join-Path $env:TEMP ("sunar-browser-" + [guid]::NewGuid())
$edge = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft\Edge\Application\msedge.exe'
Start-Process -FilePath $edge -WindowStyle Hidden -ArgumentList @(
  '--headless=new', '--disable-gpu', '--no-first-run',
  '--remote-debugging-port=9234', ('--user-data-dir="' + $profile + '"'),
  'http://localhost:5173/login'
)
Get-ChildItem tests/browser -Filter *.mjs |
  Where-Object Name -ne 'cdp.mjs' | Sort-Object Name | ForEach-Object {
    node $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Fixture gagal: $($_.Name)" }
  }
```

Helper CDP memilih target halaman pertama: pastikan tab aplikasi adalah target yang dipakai, bukan halaman internal browser. Fixture mengganti adapter Axios dengan mock; jangan menyalin environment rahasia atau menjalankan mutation terhadap database existing. Screenshot disimpan di direktori sementara, bukan repository.

Pengujian browser mencakup keyboard, fokus, accessibility tree, speech stub, responsivitas 320–1440px, kondisi kosong/gagal/parsial, timeout, dan respons lama. Mock frontend tidak membuktikan rollback/cleanup transaksi backend atau audio/screen reader perangkat nyata.

## Referensi teknis

- [Konfigurasi Vite](vite.config.js), [shadcn/ui](components.json), dan [routing](src/routes/AppRoutes.jsx).
- [Komponen tanggal](src/components/ui/date-picker.jsx) dan [Select/Combobox](src/components/ui/select-control.jsx).
- [Layanan jadwal](src/services/schedules.js) dan [normalisasi notifikasi](src/services/notifications.js).
- [Lisensi Plus Jakarta Sans — SIL OFL](src/assets/fonts/OFL-Plus-Jakarta-Sans.txt).
- [Tailwind CSS dengan Vite](https://tailwindcss.com/docs/installation/using-vite), [konfigurasi shadcn/ui](https://ui.shadcn.com/docs/components-json), dan [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis).
- Untuk kontrak backend, baca `backend/API_CONTRACT.md` dan implementasi route/validator/service pada checkout backend tim; sebagian contoh dokumentasi dapat tertinggal dari source aktual.

Perbarui README ini saat perilaku aplikasi berubah. Dokumentasi frontend dipusatkan di sini, tanpa membuat dokumen terpisah per tahap pengerjaan.
