# Sunar Sanggita Music — A26-CS143

Frontend capstone ASAH by Dicoding untuk sistem penjadwalan les musik.
Role pengguna: admin dan pengajar penyandang disabilitas netra.

## Menjalankan project

```sh
npm install
npm run dev
npm run lint
npm run build
```

Jika PowerShell memblokir npm.ps1, gunakan npm.cmd sebagai pengganti npm.

## Struktur frontend

```text
src/
  assets/             # Gambar dan aset lokal
  components/
    ui/               # Komponen shadcn/ui (JSX), sesuai kebutuhan desain
    common/           # Komponen bersama lintas halaman
  data/               # Dummy data; state interaktif menggunakan useState
  hooks/              # Custom React hooks
  layouts/            # Kerangka halaman dan navigasi bersama
  lib/utils.js        # cn(): menggabungkan class dan konflik utility Tailwind
  pages/
    admin/            # Menunggu desain
    pengajar/         # Menunggu desain
  routes/             # Konfigurasi React Router saat halaman tersedia
  services/api.js     # Axios client; autentikasi dan Data Studio API lokal aktif
  utils/              # Fungsi murni seperti format tanggal
  App.jsx             # Router dan state pengguna sementara
  main.jsx            # Entry point React
  index.css           # Tailwind v4, token tema, dan fokus keyboard
```

Folder kosong memakai .gitkeep agar dapat disimpan ke Git.
Alias @/ menunjuk ke src/, dikonfigurasi pada Vite dan jsconfig.json.

## Tailwind dan shadcn/ui

Tailwind v4 menggunakan @tailwindcss/vite di vite.config.js serta import
Tailwind di src/index.css; tidak membutuhkan tailwind.config.js atau PostCSS
terpisah untuk setup ini.

Setup shadcn dilakukan manual: components.json memakai tsx: false dan
rsc: false, sehingga komponen baru berupa JavaScript/JSX. Kolom config
Tailwind sengaja kosong untuk v4. Dependensi dasar: class-variance-authority,
clsx, tailwind-merge, lucide-react, dan tw-animate-css.

Komponen dan dependensi primitive ditambahkan ketika desain membutuhkannya:

```sh
npx shadcn@latest add button
```

Token global netral menjadi fondasi; halaman login memiliki styling sesuai referensi.

## Dummy data dan REST API

Autentikasi, Data Studio dan Data Pengajar telah terhubung ke backend lokal melalui Axios. Katalog Instrumen dan Studio dipakai pada form Pengajar; Cabang hanya untuk relasi internal Studio. Data Siswa, Jadwal, Dashboard, Konfirmasi dan Pengingat masih memakai sumber dummy bersama di src/data/ dan AdminDataProvider, termasuk master simulasi yang diperlukan halaman tersebut.

Salin .env.example menjadi .env.local untuk VITE_API_BASE_URL lokal. Client api memakai Bearer token dalam memori dan menangani sesi kedaluwarsa. Variabel VITE_* tersedia di browser; jangan isi dengan rahasia. Rincian setup ada pada bagian integrasi autentikasi di akhir dokumen.

## Aksesibilitas saat implementasi desain

- Gunakan landmark header, nav, main, dan heading berurutan.
- Gunakan button untuk aksi dan link untuk navigasi dengan nama yang jelas.
- Hubungkan label ke input dan deskripsi error; jangan mengandalkan warna saja.
- Pertahankan fokus terlihat, urutan Tab alami, dan akses seluruh aksi via keyboard.
- Saat navigasi dibuat, tambahkan skip link dan kelola fokus setelah navigasi.
- Uji keyboard dan screen reader terutama alur pengajar; primitive UI saja belum menjamin aksesibilitas.

Referensi konfigurasi: https://ui.shadcn.com/docs/components-json

## Halaman login

Login berada di `/login`; background, logo asli, glassmorphism, tombol gradient, font Plus Jakarta Sans lokal, dan layout responsive tetap dipertahankan.

Admin masuk memakai username/password API. Pengajar memakai Kode Pengajar dan PIN enam digit dari admin. Keduanya memakai POST /api/auth/login lalu GET /api/auth/me; tidak ada login dummy cadangan. Lihat bagian “Integrasi autentikasi API lokal” di akhir dokumen untuk setup dan hasil pengujian terbaru. Kredensial demo lokal tersedia pada API_CONTRACT.md backend.

Komponen utama: `pages/Login.jsx`, `components/common/LoginField.jsx`, `services/auth.js`, `services/api.js`, `hooks/useAuthSession.js`, `utils/validateLogin.js`, dan `routes/AppRoutes.jsx`. State sesi berada di memori; checkbox Ingat saya hanya menyimpan username. Shared state data halaman lain tetap terpisah dari sesi dan tidak dihapus saat logout.

Tidak ada registrasi mandiri. Footer menampilkan “Kesulitan masuk? Hubungi admin.” Semantik radio native, label field, pesan validasi, serta fokus heading tetap tersedia. Pengujian langsung dengan TalkBack dan keyboard virtual Android masih diperlukan.

## Layout admin dan Dashboard Admin

Route `/admin/dashboard` sekarang menggunakan AdminLayout dan dashboard sesuai
referensi Figma. Halaman login dan CSS login dipertahankan. Dashboard pengajar
masih placeholder lama, tidak dikembangkan pada tahap ini.

File baru:
- `src/layouts/AdminLayout.jsx` dan `admin.css`: sidebar, Outlet, skip link,
  fokus heading setelah navigasi, serta layout responsif.
- `src/components/admin/AdminSidebar.jsx`: logo asli, NavLink dengan active state,
  tujuh menu, dan tombol Keluar.
- `src/components/admin/StatCard.jsx` dan `DashboardCard.jsx`: komponen card reusable.
- `src/components/admin/ScheduleCard.jsx`: filter waktu/instrumen dan tabel jadwal.
- `src/components/admin/ScheduleCalendar.jsx`: navigasi bulan dan pemilihan tanggal.
- `src/components/admin/DashboardSummaryCards.jsx`: urgent, pengingat, kapasitas studio.
- `src/pages/admin/AdminDashboard.jsx`: komposisi dashboard dan state filter bersama.
- `src/pages/admin/AdminPlaceholder.jsx`: placeholder enam menu admin selain dashboard.
- `src/data/adminDashboard.js`: seluruh dummy data dashboard dan fungsi filter.
- `src/utils/dates.js`: format tanggal Indonesia dengan zona Asia/Jakarta,
  pergeseran hari/bulan, dan perhitungan kalender.

Perubahan file yang sudah ada:
- `src/App.jsx`: callback logout mengosongkan state pengguna.
- `src/routes/AppRoutes.jsx`: nested route admin dengan guard role; logout
  mengembalikan pengguna ke login melalui guard yang sama.
- `src/index.css`: palet admin dalam CSS variables dan token Tailwind `admin-*`.

Fitur yang berjalan:
- Login admin menuju dashboard; Keluar menghapus sesi React state.
- Sidebar aktif berdasarkan route, tombol detail menuju placeholder terkait.
- Filter Hari Ini/Besok dan instrumen; kondisi kosong tampil bila tidak cocok.
- Klik tanggal kalender memperbarui tabel; filter instrumen tetap dipertahankan.
- Navigasi bulan/tahun dan titik jadwal berdasarkan tanggal dummy.
- Progress kapasitas menggunakan elemen progress dengan value/max dari data.
- Status pengiriman pengingat memakai teks dan badge, termasuk styling Gagal.

Data demo memakai tanggal relatif terhadap hari ini di Asia/Jakarta. Statistik
12/3/12 adalah angka contoh terpisah; tabel hanya berisi sampel jadwal. Kapasitas
studio mensimulasikan slot 08:00–09:00, belum tersambung ke filter atau backend.
Belum ada request API atau pengiriman pengingat sungguhan.

Layout desktop memiliki sidebar sticky dengan scroll mandiri bila viewport pendek.
Pada mobile, sidebar menjadi panel navigasi di atas konten; card bertumpuk dan
tabel memiliki scroll lokal. Main content tetap dapat scroll vertikal.

Validasi: npm run lint dan npm run build lulus. Pemeriksaan fungsi mencakup filter,
kondisi kosong, zona waktu Jakarta, tahun kabisat, perpindahan bulan/tahun, dan
rasio kapasitas. Alat browser tidak tersedia dalam sesi pengerjaan sehingga
verifikasi visual langsung pada 1366x768, 1536x864, dan mobile belum dilakukan.

## Manajemen Jadwal Les

Route `/admin/jadwal-les` memakai AdminLayout dan sidebar yang sama. Tampilan
login tidak diubah. Header dashboard diekstrak menjadi AdminHeader dengan markup
dan class yang sama; StatCard sekarang hanya menampilkan panah jika prop to ada.
Dashboard tetap memakai ketiga panahnya, sedangkan halaman jadwal memakai empat
card tanpa panah. Tidak ada dependency tambahan.

File baru:
- `src/pages/admin/LessonSchedules.jsx` dan `lessonSchedules.css`: komposisi halaman,
  state filter, pagination, dan handler aksi yang menyimpan tipe aksi serta ID jadwal.
- `src/components/admin/AdminHeader.jsx`: header reusable dengan opsi breadcrumb.
- `src/components/admin/schedules/ScheduleFilters.jsx`: pilihan hari, tiga select
  native yang ramah keyboard, pencarian, dan tombol tambah.
- `src/components/admin/schedules/LessonScheduleTable.jsx`: tabel tujuh kolom,
  aksi berlabel/tooltip, empty state, jumlah hasil dan pagination enam baris.
- `src/components/admin/schedules/SlotCapacity.jsx`: progress value/max, jam slot,
  sisa kuota atau teks Penuh; Visit memakai tanda strip.
- `src/data/lessonSchedules.js`: jadwal minggu berjalan, daftar opsi filter,
  statistik contoh, dan kapasitas slot yang terpisah dari UI.
- `src/utils/lessonSchedules.js`: fungsi murni filter/pencarian dan pagination.

File yang diubah: StatCard.jsx, AdminDashboard.jsx (pemakaian header reusable),
serta AppRoutes.jsx (mengganti placeholder Jadwal Les).

Data demo berisi 12 jadwal untuk masing-masing hari dalam minggu berjalan,
dengan tanggal awal Asia/Jakarta. Sampel dashboard dipakai kembali bila tanggalnya
berada pada minggu tersebut; contoh siswa dari Figma melengkapi data. Tanggal,
hari, jam mulai/selesai, siswa, instrumen, pengajar, studio, jenis lokasi, alamat
Visit, dan referensi slot disimpan terpisah. Pilihan pengajar berasal dari data.
Statistik 50/12/3/2 adalah angka referensi desain, bukan agregasi 84 baris sampel.

Kapasitas slot diidentifikasi dengan kombinasi tanggal, studio, jam mulai dan
jam selesai. Setiap baris mengacu ke slot tersebut sehingga tampilan jam selalu
konsisten. Kapasitas terpakai adalah simulasi kuota slot, bukan jumlah baris yang
lolos filter. Backend nantinya menentukan validasi dan penguncian sebenarnya.

Filter hari, studio, instrumen, pengajar dan pencarian bekerja bersamaan; setiap
perubahan filter mereset halaman ke 1. Search menggunakan kecocokan sebagian nama
tanpa membedakan kapital. Previous/Next dinonaktifkan di batas halaman.

Tambah/Edit/Detail hanya memicu pesan status bahwa fitur menunggu desain. Handler
Edit/Detail menerima ID jadwal. Belum ada form, modal, perubahan data, API, atau
backend. Sumber dummy bukan kontrak REST API final.

Lint/build dan pemeriksaan fungsi filter, pencarian gabungan, pagination, empty
state, ID unik serta kecocokan kapasitas slot berhasil. Belum ada verifikasi
visual browser langsung; layout desktop menggunakan ukuran mengikuti admin yang
ada dan tabel dapat digeser lokal bila ruang sempit.

## Modal Tambah Jadwal Baru

Tombol tambah sekarang membuka satu AddScheduleDialog dengan dua kondisi tampilan:
studio fisik/default dan Visit. Halaman lain, CSS halaman utama dan routing tidak
berubah. Edit/Detail tetap placeholder.

File baru:
- `src/components/ui/dialog.jsx`: komposisi Dialog shadcn/ui berbasis Radix,
  portal, overlay, title/description, serta tombol tutup.
- `src/components/admin/schedules/AddScheduleDialog.jsx` dan `addScheduleDialog.css`:
  modal putih maksimal 700px, overlay lavender dengan backdrop blur seluruh
  viewport, scroll internal, form, validasi dan kondisi Visit.
- `src/components/admin/schedules/ScheduleFormField.jsx`: select berlabel,
  ikon kiri dengan divider, chevron kanan, required dan pesan error.
- `src/data/scheduleForm.js`: opsi siswa/pengajar dari data awal, relasi instrumen
  pengajar dari pasangan yang ada, jam dummy 08:00–20:00 per 30 menit, reset form.
- `src/utils/addLessonSchedule.js`: validasi, pemeriksaan kapasitas, penambahan
  immutable, tanggal hari pilihan dan pembaruan statistik.

File diubah: LessonSchedules.jsx (state data dan dialog, save), ScheduleFilters.jsx
(ref tombol untuk pemulihan fokus). package.json/package-lock.json menambahkan
@radix-ui/react-dialog, primitive yang diperlukan untuk Dialog shadcn/ui.

Siswa/instrumen/pengajar/studio diambil dari dummy yang ada. Mengganti instrumen
mereset pengajar bila tidak cocok. Visit menampilkan alamat wajib dan catatan
opsional tanpa ikon/placeholder tambahan; mengganti ke studio fisik mengosongkan
keduanya. Data studio fisik baru tidak menyimpan alamat/catatan Visit.

Simpan memeriksa semua kolom, kecocokan instrumen/pengajar, urutan jam, dan kuota
studio pada tanggal/hari serta rentang jam. Interval beririsan juga diperiksa;
slot penuh ditolak. Slot baru sementara memakai maksimum 6. Kuota demo pada slot
beririsan bertambah satu saat jadwal studio disimpan. Model ini konservatif untuk
interval yang saling tumpang tindih dan bukan aturan final penjadwalan backend.
Visit tidak menggunakan atau mengubah kapasitas studio.

Hari dipetakan ke tanggal di minggu berjalan, konsisten dengan data halaman utama.
Setelah simpan, modal ditutup dan form direset saat unmount. Filter diarahkan ke
hari dan nama siswa tersimpan agar hasil mudah ditemukan. Tabel memakai state
terbaru; statistik awal referensi 50/12/3/2 bertambah sesuai jadwal lokal baru
(total, hari ini, mendatang, Visit). Nilai awal tetap angka demo, bukan agregasi
seluruh data sampel. Data kembali ke awal ketika halaman dimuat ulang/dilepas.

Radix menangani focus trap, Escape, penguncian interaksi latar belakang. Fokus
kembali ke tombol Tambah setelah tutup/simpan/batal. Fokus error dipindahkan
setelah pesan dan aria-describedby selesai dirender. Tombol Batal/X tidak
menyimpan data. Tidak ada backend, WhatsApp, atau request API.

Pemeriksaan logika berhasil: field wajib, kompatibilitas/reset pengajar, jam salah,
slot penuh/beririsan, penyimpanan immutable, Visit wajib/opsional dan reset,
filter/pencarian, pembaruan statistik, slot baru, dan pergantian bulan.
Pengujian interaksi keyboard serta tampilan browser langsung belum dilakukan
karena alat browser tidak tersedia di sesi ini.

## Toast notification (Sonner)

Dependency Sonner telah diperiksa lalu dipasang karena belum tersedia.
`src/components/ui/sonner.jsx` menyediakan Toaster reusable bergaya shadcn/ui;
hanya satu instance dipasang di `src/App.jsx`. Halaman admin lain dapat memakai
`import { toast } from 'sonner'`, lalu `toast.success`, `toast.warning`, atau
`toast.error` tanpa memasang Toaster tambahan.

Konfigurasi: kanan atas viewport, putih, radius 14px, soft shadow, font Arial
sesuai dashboard, ikon Lucide hijau/oranye/merah, tombol X dengan accessible name
Indonesia, dan durasi 5000ms (timer mengikuti perilaku pause interaksi Sonner).
CSS terisolasi di `src/components/ui/sonner.css`; tidak ada overlay atau blur toast.
Sonner menyediakan live region polite untuk pengumuman screen reader.

Alur simpan pada LessonSchedules.jsx:
- Validasi field wajib tetap menampilkan error pada field terkait.
- Kapasitas penuh menghasilkan reason capacity pada util addLessonSchedule,
  menampilkan warning dan mempertahankan modal serta seluruh isian.
- Exception saat menyiapkan penyimpanan dummy ditangkap, menampilkan toast error
  serta pesan error inline di modal. Tidak ada tombol simulasi gagal tambahan.
- Setelah data, tabel/statistik, dan penutupan modal dikomit React, efek sukses
  menampilkan judul "Jadwal berhasil ditambahkan!" dan deskripsi
  "Jadwal les baru telah berhasil disimpan." Modal unmount sehingga form direset.
- Notifikasi sukses inline sebelumnya diganti toast agar tidak diduplikasi.
- Setelah API tersedia, update state dan pemicu toast sukses harus ditempatkan
  sesudah response sukses dari backend, bukan saat request baru dimulai.

AddScheduleDialog.jsx mencegah interaksi toast dianggap klik di luar yang menutup
modal. CSS toast menjaga tombol tutup dapat diklik saat Dialog mengunci halaman.
Focus trap dan mekanisme modal tetap ditangani Radix.

Lint/build lulus; pemeriksaan reason validasi/kapasitas, penyimpanan sukses, serta
render live region Sonner lulus. Pengujian interaksi browser dan screen reader
langsung belum dilakukan di sesi ini.

## Edit Jadwal

Edit terbuka lewat SquarePen di tabel atau tombol Edit pada Detail. Transisi dari
Detail menunggu cleanup Dialog dan pemulihan fokus selesai sebelum membuka Edit,
sehingga tidak ada dua modal/overlay aktif. Form diisi dari ID state terkini dan
menggunakan draft lokal; Batal/X/Escape tidak mengubah data.

File baru: `components/admin/schedules/EditScheduleDialog.jsx`,
`editScheduleDialog.css`, dan `utils/editLessonSchedule.js`.
Integrasi state/hasil simpan ada di LessonSchedules.jsx. ScheduleFormField kini
mendukung field tanpa ikon; tampilan Tambah tidak berubah. Detail memiliki callback
setelah tutup, tanpa perubahan desain. Statistika memakai delta perubahan hari/
lokasi terhadap asal data demo, dengan total jadwal tetap sama saat edit.

Kelima dropdown utama menggunakan label di kiri dan dropdown tanpa ikon kiri.
Dua field jam menggunakan label atas dan Clock. Visit memakai container yang sama
dengan Tambah, mengisi alamat/catatan lama dan meresetnya saat beralih ke studio.
Overlay, Dialog, tombol, error inline, dan toast menggunakan komponen yang ada.

Update immutable memakai ID dan posisi baris lama. Kuota lama dilepas pada salinan
state sebelum pemeriksaan tujuan sehingga jadwal tidak dihitung dua kali, termasuk
saat menyimpan slot penuh tanpa pindah. Setelah validasi tujuan dan bentrok pengajar
berhasil, state baru dikomit. Bentrok memakai tanggal, pengajar, dan interval yang
saling beririsan; ID yang diedit dikecualikan. Jadwal Visit tidak memakai kuota.
Model slot tetap simulasi konservatif frontend; backend menentukan aturan final.

Cara uji:
- Klik Edit di tabel; ubah lalu Batal, buka ulang dan pastikan data asli tetap.
- Buka Eye lalu Edit; pastikan hanya satu modal tampil dan semua field terisi.
- Ubah studio ke Visit, isi alamat/catatan lalu simpan; buka detail hasil terbaru.
- Ubah Visit ke studio yang tersedia; pastikan alamat/catatan hilang dan kuota naik.
- Coba tujuan Senja 10:00–11:00 yang penuh; warning muncul dan modal tetap terbuka.
- Coba pengajar Budi pada waktu jadwal Budi lainnya; warning bentrok muncul.
- Pindahkan jadwal ke hari/jam kosong, lalu cek filter hari, ID, jumlah baris,
  kapasitas lama/baru dan statistik. Setelah simpan, filter otomatis mengikuti siswa/hari.

Lint/build lulus; pengujian logika mencakup self exclusion, slot penuh tidak pindah,
ID/jumlah baris tetap, Studio–Visit–Studio, pergantian hari, statistik, bentrok,
kapasitas tujuan, alamat wajib dan data asli tetap utuh saat gagal. Tampilan browser,
transisi fokus dan screen reader belum diuji langsung dalam sesi ini.
Tidak ada dependency baru, backend, API, WhatsApp atau fitur hapus.

## Data Siswa dan sumber data bersama

Route `/admin/data-siswa` kini menampilkan halaman utama Data Siswa. Header,
StatCard, AdminLayout dan Sidebar dipakai kembali. Total dihitung dari panjang
registry siswa (awal 50), tidak mengikuti pencarian. Search case-insensitive
mereset halaman ke 1. Tabel maksimal 10 baris, nomor berlanjut, empty state,
Previous/Next dan ellipsis; handler Tambah/Detail/Edit masih menampilkan pesan
placeholder berbasis ID, tanpa modal atau perubahan data siswa.

File baru:
- `data/students.js`: registry tunggal 50 siswa, ID stabil, instrumen dan
  parentPhone string. Seluruh siswa jadwal sebelumnya tetap tersedia, termasuk
  nama singkat Sagara/Rani sebagai data terpisah tanpa menebak kesamaan identitas.
- `contexts/AdminDataProvider.jsx`, `contexts/adminDataContext.js`,
  `hooks/useAdminData.js`: state siswa dan jadwal bertahan selama AdminLayout
  terpasang; reset saat logout/reload. Setter siswa tersedia untuk fitur berikutnya.
- `pages/admin/Students.jsx` dan `students.css`: komposisi halaman dan state pencarian.
- `components/admin/students/StudentToolbar.jsx`, `StudentTable.jsx`: search,
  aksi berlabel/tooltip, tabel dan footer pagination.
- `components/admin/Pagination.jsx`, `pagination.css`, `utils/pagination.js`:
  komponen dan logika pagination bersama. Jadwal memakai mode tanpa ellipsis agar
  tampilan sebelumnya tetap sama.
- `utils/students.js`: filter nama dan format nomor telepon untuk tampilan.

Penyesuaian minimal relasi jadwal:
- Data dashboard/jadwal awal memiliki studentId yang dimigrasikan dari seed lama.
  Nama pada seed hanya membantu migrasi; relasi runtime memakai ID.
- Dropdown Tambah/Edit memakai value ID dan label nama dari state siswa terbaru.
  Validasi serta penyimpanan jadwal memakai ID, dengan snapshot nama untuk
  kompatibilitas tampilan. Nama yang ditampilkan diproyeksikan ulang dari registry.
- LessonSchedules memakai data dari provider, sehingga navigasi Data Siswa tidak
  menghilangkan hasil Tambah/Edit jadwal. Kualifikasi pengajar tetap berasal dari
  data awal, tidak berubah sebagai akibat edit jadwal.
- Dashboard tetap memakai sampel jadwal dan angka demo yang sudah ada, tetapi
  referensi studentId dan nama siswa memakai registry bersama. Desainnya tidak berubah.
- Modal siswa berikutnya dapat memanggil setStudents secara immutable; siswa baru
  langsung muncul di dropdown jadwal dan perubahan nama direfleksikan lintas halaman.

File existing yang disesuaikan: AdminLayout, AppRoutes, LessonSchedules,
AdminDashboard, data/adminDashboard, data/lessonSchedules, data/scheduleForm,
utils/addLessonSchedule, utils/editLessonSchedule, utils/lessonSchedules,
serta LessonScheduleTable untuk pemakaian Pagination bersama.

Validasi lulus: lint/build, 50 ID unik dan nomor telepon string, pencarian kapital,
nomor halaman lanjutan, ellipsis, empty state, relasi seluruh jadwal ke siswa,
proyeksi perubahan nama, siswa baru pada opsi/simpan jadwal, regresi edit slot penuh,
serta render route Data Siswa, Jadwal Les dan Dashboard. Tampilan dan navigasi
browser langsung belum diuji di sesi ini; tidak ada dependency baru, API, backend
atau database. Struktur dummy bukan kontrak API final.

## Modal Tambah Siswa

`components/admin/students/AddStudentDialog.jsx` memakai Dialog/overlay global,
style dasar modal jadwal, dropdown instrumen bersama, Input/Button, dan Sonner
root. Input teks/telepon reusable ada di `StudentFormInput.jsx`, penyesuaian CSS
terisolasi di `addStudentDialog.css`. Tiga field wajib saja ditampilkan.

`utils/addStudent.js` memvalidasi nama nonkosong, instrumen yang tersedia, dan
format seluler Indonesia secara sementara (08, panjang 10–13 digit; +62 diubah
ke 0; spasi/tanda hubung dibuang). Format tidak memverifikasi nomor aktif atau
WhatsApp. Kontak disimpan sebagai string, nama/nomor duplikat tidak ditolak.

Students.jsx kini menyimpan siswa dengan ID student-local-UUID ke shared state
secara immutable; modal ditutup/reset dan toast sukses ditampilkan setelah commit.
Tabel otomatis difilter ke nama tersimpan dan halaman yang memuat siswa baru.
Total dan pagination mengikuti state, opsi siswa jadwal langsung membaca registry
terbaru. StudentToolbar.jsx meneruskan ref untuk pengembalian fokus tombol tambah.
Batal/X/Escape tidak menyimpan. Validasi error tetap pada field dan modal tetap
terbuka; error penyimpanan memakai toast gagal dan pesan inline.

Tidak ada jadwal otomatis, pengiriman pesan, backend, API, atau dependency baru.
Detail/Edit Siswa tetap placeholder. Data hilang saat reload/logout.
Pemeriksaan lulus: field wajib/format invalid, normalisasi 08/+62, duplikat,
jumlah 51 setelah penambahan, pencarian/pagination, serta relasi ID siswa baru pada
Tambah/Edit jadwal. Lint/build lulus; visual dan keyboard/screen reader di browser
belum diuji langsung di sesi pengerjaan.

## Modal Edit Siswa

Edit Siswa sudah menggantikan placeholder SquarePen. File baru:
`components/admin/students/EditStudentDialog.jsx`, `editStudentDialog.css`, dan
`utils/editStudent.js`. Students.jsx menangani commit shared state, filter hasil,
toast dan pengembalian fokus; StudentTable menandai kedua aksi sebagai pemicu dialog.
Tidak ada perubahan desain Tambah/Detail atau dependencies baru.

Form diisi berdasarkan ID dan menggunakan draft lokal, field Input/dropdown yang
sama dengan Tambah serta prepareStudent untuk validasi/normalisasi 08/+62.
Batal/X/Escape membuang draft. Simpan mempertahankan ID, urutan dan jumlah siswa.
Data detail dan nama jadwal diproyeksikan dari registry terbaru; pilihan dropdown
jadwal juga mengikuti registry yang sama. Slot, kapasitas, instrumen serta pengajar
jadwal tidak dimutasi ketika data siswa diedit.

Perubahan instrumen yang berbeda dengan jadwal terkait menghasilkan peringatan
inline saat mengedit dan toast warning setelah simpan. Perubahan siswa tetap
diperbolehkan; jadwal lama harus diperiksa admin secara terpisah. Ini kebijakan
dummy sementara sebelum kontrak backend tersedia. Tidak ada container Informasi
Tambahan pada tampilan normal Edit Siswa.

Uji: buka SquarePen pada beberapa siswa; pastikan nama/instrumen/nomor tersimpan
terisi. Ubah lalu Batal dan buka ulang. Submit nama kosong/nomor salah untuk error
inline tanpa sukses. Simpan nama/nomor valid, cek Total Siswa tetap dan Detail
memakai nilai terbaru. Pindah ke Jadwal Les, cari nama baru, lalu periksa opsi
Tambah/Edit Jadwal. Ubah instrumen siswa yang punya jadwal untuk peringatan,
kemudian pastikan instrumen/pengajar/slot jadwal tidak berubah.

Lint/build dan pemeriksaan logika draft/validasi, ID/jumlah tetap, duplikat kontak,
normalisasi, warning, pencarian/dropdown dan integritas jadwal lulus. Pengujian
visual, keyboard, toast dan screen reader langsung di browser belum dilakukan.

## Data Pengajar

Route `/admin/data-pengajar` menggunakan Header, StatCard, AdminLayout/Sidebar,
Input/Button dan Pagination yang sudah ada. Halaman baru ada di
`pages/admin/Teachers.jsx`, `teachers.css`, dan tabel di
`components/admin/teachers/TeacherTable.jsx`; filter teks di `utils/teachers.js`.
Pencarian nama case-insensitive mereset pagination, maksimal 10 pengajar per
halaman, nomor berlanjut, empty state dan live status tersedia. Tambah/Detail/Edit
masih handler placeholder berdasarkan ID internal. Tidak ada pengelolaan akun.

`data/teachers.js` menjadi registry tunggal di AdminDataProvider, dengan setter
untuk tahap berikutnya. ID internal teacher-NNN berbeda dari accountId PGNNN yang
ditampilkan; keduanya stabil, bukan kredensial login. Nomor telepon sintetis string.
Instrumen dan studio berupa array. Nama jadwal diproyeksikan dari teacherId pada
shared state dan Dashboard; dropdown, validasi, filter serta pengecekan bentrok
menggunakan teacherId. Nama yang tersimpan pada jadwal hanya snapshot kompatibilitas.

Total awal adalah 11, bukan 8: delapan pengajar referensi ditambah Wira, Bayu, Zaki
yang sudah dipakai jadwal. Keahlian lama (misalnya Piano pada Ayu, Vocal pada Budi,
Gitar pada Wanri) tetap tersedia. Jadwal lama, studio, instrumen dan kuota tidak
diubah. Penempatan tetap pada master belum membatasi pilihan studio jadwal.

`data/musicCatalog.js` mengekstrak master yang sudah ada: Drum/Gitar/Keyboard/Piano/
Vocal dan studio fisik Neon/Melodi/Senja/Monokrom. Visit tetap jenis lokasi, bukan
penempatan studio. Chord, Tone dan Biola dari referensi belum terdaftar pada master;
disimpan sebagai pendingStudioNames/pendingInstrumentNames dan ditampilkan sebagai
teks '(belum terdaftar)'. Ketiganya tidak otomatis dibuat sebagai master/pilihan
penjadwalan. Data ini bukan spreadsheet resmi atau kontrak API final.

Penyesuaian existing: AdminDataProvider, AppRoutes, data/adminDashboard,
data/lessonSchedules, data/scheduleForm, util add/edit/filter jadwal, dropdown
Tambah/Edit Jadwal, filter pengajar dan proyeksi nama Dashboard. Tidak ada perubahan
Login, styling halaman lama, pembatasan studio, backend, API atau dependency baru.

Lint/build lulus. Pemeriksaan meliputi ID unik, master valid, nomor string,
pencarian, halaman 1/2, relasi semua jadwal lama, nama pengajar terbaru, opsi
pengajar baru, tambah/edit/pengecualian diri dan bentrok berbasis ID, serta render
empat route admin. Visual/navigasi browser langsung belum diuji di sesi ini.

## Modal Tambah Pengajar

`components/admin/teachers/AddTeacherDialog.jsx` memakai desain Tambah Siswa,
Dialog/overlay global, input ikon, container informasi dan Sonner root. Empat field
saja: nama, instrumen multi-select, studio fisik multi-select dan telepon.
`components/common/MultiSelectField.jsx` + `multiSelectField.css` dapat digunakan
lagi untuk Edit Pengajar: trigger berlabel, checkbox native, chip yang dapat
dihapus, pilihan tetap terbuka saat dicentang, status pilihan screen reader,
visible focus dan pembungkusan chip. Pilihan tidak dapat ditambahkan dua kali.

`utils/phone.js` mengekstrak validasi/normalisasi nomor yang sama untuk Siswa dan
Pengajar tanpa perubahan aturan. `utils/addTeacher.js` memvalidasi nama, minimal
satu instrumen/studio master, tanpa duplikat, serta telepon. Visit/Chord/Tone tidak
tersedia sebagai studio tetap. ID hanya dibuat setelah validasi sukses: UUID
internal, accountId dari nomor PG terbesar + 1 (seed saat ini PG011 -> PG012).
Identitas ini bukan kredensial autentikasi dan Login tidak diubah.

Teachers.jsx menangani shared state immutable, toast setelah commit, filter hasil
ke nama tersimpan, dan halaman yang memuat data baru. Batal/X/Escape membuang form;
fokus kembali ke tombol Tambah Pengajar. Error field ditampilkan inline dan modal
tetap terbuka, exception menghasilkan toast gagal. Total/jumlah/pagination mengikuti
state. Dropdown pengajar jadwal langsung mengikuti master dan keahlian pengajar
baru; tidak ada perubahan pembatasan studio jadwal atau pilihan Visit.

Validasi lulus: lint/build, pembuatan ID hanya sesudah valid, PG012/PG013 unik,
checkbox/chip markup, validasi array/duplikat, normalisasi nomor sama dengan Siswa,
penolakan Visit/studio belum terdaftar, pencarian/pagination serta referensi pengajar
baru pada jadwal. Menambah master pengajar tidak otomatis membuat jadwal.
Interaksi keyboard, toast, focus trap dan visual browser belum diuji langsung.
Detail/Edit Pengajar masih placeholder. Tidak ada dependency baru, API, backend,
database atau pengiriman WhatsApp.

## Modal Edit Pengajar

EditTeacherDialog.jsx dan editTeacherDialog.css memakai gaya Edit Siswa, Dialog/
overlay global, input reusable dan MultiSelectField Tambah Pengajar. ID akun
read-only berwarna abu-abu dengan keterangan, tidak masuk draft editable.
Draft menyalin array instrumen/studio; Batal/X/Escape tidak memutasi shared state.

utils/editTeacher.js memakai validateTeacher (kini menerima katalog opsional,
default Tambah tetap sama). Penyimpanan mempertahankan ID internal/accountId,
jumlah dan urutan data, menormalisasi nomor, lalu memperbarui master immutable.
Teachers.jsx mengintegrasikan commit, pencarian, halaman hasil, toast setelah
commit dan pemulihan fokus. TeacherTable kini menandai Edit sebagai pemicu Dialog.

Penghapusan keahlian/studio yang masih dipakai jadwal dengan teacherId terkait
memblokir simpan dengan error field dan warning. Visit diabaikan dalam pemeriksaan
penempatan studio fisik dan tetap tersedia pada penjadwalan. Ketidaksesuaian seed
lama yang sudah ada tidak diperbaiki otomatis dan tidak menghalangi edit nama/
nomor; pemeriksaan memblokir ketidaksesuaian baru akibat penghapusan pilihan.
Referensi warisan Chord/Tone/Biola tetap terpilih bila dimiliki pengajar semula,
dipertahankan sebagai pending, bukan master/pilihan baru pada modal Tambah.

Uji: buka Edit beberapa pengajar, ubah chip/input lalu Batal dan buka ulang.
Coba nama kosong, nomor salah, hapus semua pilihan, dan hapus Gitar/Neon milik
Ayu yang masih dipakai jadwal. Simpan seharusnya ditolak pada konflik. Edit nama/
nomor atau tambah studio yang valid, lalu periksa Detail, pencarian, dropdown
jadwal dan nama jadwal berdasarkan teacherId. Pastikan total dan ID tetap.

Lint/build serta pengujian logika draft, validasi, blok konflik, ID/jumlah tetap,
proyeksi nama, referensi warisan, perubahan pengajar tanpa jadwal, regresi tambah,
dan integritas jadwal/kapasitas lulus. Interaksi browser, toast, fokus keyboard dan
screen reader belum diuji langsung. Tidak ada dependency baru, API atau backend.

## Data Studio dan master bersama

Halaman `/admin/data-studio` ada di `pages/admin/Studios.jsx` + `studios.css`;
tabel di `components/admin/studios/StudioTable.jsx`, pencarian di `utils/studios.js`.
Memakai Header/StatCard, styling Data Siswa dan Pagination bersama. Enam studio
fisik, Total dinamis, pencarian nama case-insensitive, maksimal 10 baris, empty
state, nomor urut berlanjut, aksi berlabel/tooltip. Tambah/Detail/Edit hanya
handler placeholder berbasis ID. Kapasitas ditampilkan dengan Users dan teks
jumlah Siswa / Per slot; tidak ada kuota terpakai atau progress bar pada master.

`data/studios.js` menjadi registry tunggal: ID eksplisit stabil, nama, lokasi,
maxCapacity number. Seed Neon/Senja/Monokrom/Chord/Melodi/Tone memakai Lokasi A–F
serta maksimum contoh 6, tetapi komponen dan validasi mendukung nilai berbeda.
Visit tidak termasuk master dan master tidak menyimpan atribut used.
Chord/Tone yang sebelumnya pending kini resmi masuk registry dummy atas instruksi
Data Studio; penempatan seed pengajar ke keduanya dipertahankan sebagai studioIds.
Biola masih pending karena tidak termasuk master instrumen.

AdminDataProvider menyediakan studios/setStudios, memproyeksikan nama studio
pengajar dari studioIds serta jadwal dan slot dari studioId. Nama lama hanya
snapshot kompatibilitas; kunci relasi menggunakan ID. Seed slot lama tetap
mempertahankan id string-nya, dan edit exact slot menggunakannya kembali.
Shared master juga memasok pilihan multi-select pengajar dan pilihan lokasi/
validasi jadwal. Studio baru tidak otomatis ditetapkan ke semua pengajar.

Penyesuaian sumber bersama: musicCatalog, teachers, lessonSchedules, scheduleForm,
AdminDataProvider, Add/EditTeacherDialog beserta util validasi/simpan, Teachers,
LessonSchedules/ScheduleFilters, addLessonSchedule, adminDashboard/AdminDashboard,
serta AppRoutes. Tampilan halaman sebelumnya dan Visit tidak diubah.

Inkonsistensi yang ditemukan: sebelumnya tidak ada ID studio (hanya nama),
Chord/Tone belum terdaftar, dan slot baru memakai maksimum hardcoded 6. Kini seed
lama diberi studioId tanpa mengganti ID jadwal/slot; maksimum validasi dan slot baru
berasal dari master. Widget Dashboard tetap memakai data used demo terpisah untuk
slot tertentu, sementara nama/maksimum membaca master. Jadwal lama yang tidak
sesuai master siswa/pengajar terbaru tidak otomatis diubah; peringatan/validasi Edit
sebelumnya tetap berlaku. Model interval kapasitas tetap simulasi konservatif
frontend, bukan aturan/penguncian final backend.

Validasi lulus: lint/build; enam ID master unik dan tanpa Visit; pencarian dan
pagination; relasi ID seluruh jadwal/pengajar; rename master; opsi studio baru pada
pengajar; maksimum berbeda (2) pada slot baru, penolakan penuh; edit tanpa hitung
ganda dan Visit; render lima route admin. Browser visual/navigasi keyboard langsung
belum diuji. Tidak ada dependency baru, modal studio, backend atau integrasi API.

## Modal Edit Studio

File baru: `components/admin/studios/EditStudioDialog.jsx`, `StudioFormFields.jsx`,
`utils/editStudio.js`, dan `utils/slotCapacity.js`. AddStudioDialog memakai field
bersama tanpa perubahan markup/desain. Studios.jsx menangani update shared state,
filter hasil, toast setelah commit dan pengembalian fokus. StudioTable menandai
Edit sebagai pemicu Dialog. Tidak ada dependency baru.

Draft memuat nama/lokasi/kapasitas berdasarkan ID, dibuang saat Batal/X/Escape.
Validasi memakai validateStudio dengan pengecualian ID sendiri. ID, jumlah baris,
relasi pengajar/jadwal dan posisi data tidak berubah. Kapasitas disimpan number.

Penurunan kapasitas diperiksa pada capacitySlots dengan studioId yang sama.
Fungsi slotUsage/overlappingCapacitySlots kini dipakai bersama dengan Tambah/Edit
Jadwal: model dummy memakai kuota interval terbesar yang beririsan, bukan jumlah
siswa harian dan bukan penjumlahan ganda beberapa snapshot kuota. Validasi ini
masih model konservatif frontend, bukan penguncian kapasitas backend.
Slot yang waktu selesainya sudah lewat (tanggal/jam Asia/Jakarta), berstatus
completed/cancelled/selesai/dibatalkan jika tersedia, atau Visit dikecualikan.
Slot aktif/mendatang yang melebihi nilai baru menghasilkan error kapasitas dengan
tanggal, jam dan jumlah terpakai. Penambahan kapasitas diizinkan.

Nama/lokasi/maksimum terbaru diproyeksikan lewat ID. Penempatan pengajar tetap,
dropdown dan nama jadwal menggunakan master terbaru, validasi penjadwalan dan sisa
kapasitas membaca maksimum baru. Raw jadwal dan penghitung used tidak dimutasi
oleh edit master. Dashboard sudah membaca nama/maksimum master terbaru, tetapi
used ringkasannya masih sampel dummy tersendiri per slot, belum hasil agregasi
penuh jadwal; desain widget tidak diubah.

Uji manual: ubah nama/lokasi lalu Batal, buka ulang; simpan dan cek Detail,
pencarian, Data Pengajar serta dropdown jadwal. Coba kapasitas naik, turun ke batas
terpakai, dan di bawah kuota slot mendatang. Kasus terakhir harus tetap membuka
modal dengan error tanggal/jam. Coba kosong, desimal, Visit dan duplikasi studio.

Lint/build lulus. Pemeriksaan logika lulus untuk 6->8/5 diterima dan 6->4 ditolak
pada slot isi 5; interval overlap/aktif; pengecualian historis/selesai/Visit;
ID/jumlah tetap; draft dan data immutable; duplikasi/field invalid; nama/penempatan
terbaru serta maksimum baru pada tambah/edit jadwal dan penolakan penuh.
Tampilan browser, interaksi keyboard/toast dan screen reader belum diuji langsung.
Tidak ada backend/API/database atau notifikasi WhatsApp.

## Konfirmasi Jadwal

Route `/admin/konfirmasi-jadwal` kini memakai ScheduleConfirmations.jsx dan
scheduleConfirmations.css, dengan ConfirmationTable.jsx. Header/sidebar dan
Pagination dipakai kembali. Tiga card horizontal menghitung semua pesan per
penerima (Terkirim/Menunggu/Gagal), tidak terpengaruh filter. Search nama snapshot
siswa dan select status bekerja gabungan, reset ke halaman 1, maksimal 10 baris.
Riwayat diurutkan createdAt terbaru. Badge teks bukan tombol. Empty state awal
dan hasil pencarian kosong dibedakan. Status adalah simulasi frontend, bukan absensi.

`utils/confirmations.js` menyediakan pembuat pasangan pesan, snapshot/perbandingan
perubahan jadwal, commit immutable dengan deduplikasi ID pesan, filter, statistik
serta format waktu Indonesia Asia/Jakarta. `data/confirmations.js` membuat enam
fixture dari siswa/pengajar/jadwal seed yang sudah ada: 3 Terkirim, 2 Menunggu,
1 Gagal. Waktu dummy relatif terhadap hari sebelumnya. Tidak ada data pribadi nyata.

AdminDataProvider kini menyimpan jadwal dan confirmations dalam satu bundle state.
commitScheduleChange dipanggil dari handler Tambah/Edit hanya setelah validasi
berhasil, membangun dua pesan lalu mengomit data/riwayat bersama. ID dan timestamp
dibuat di handler sebelum updater, bukan useEffect/re-render. Edit no-op berdasarkan
field bermakna tidak membuat pesan. Snapshot memuat ID/nama siswa/pengajar,
instrumen, studio/alamat Visit, tanggal/hari/jam. Nomor tujuan dari master disalin,
previousSnapshot/changes/previousRecipients disiapkan bila siswa atau pengajar berubah.
Riwayat lama tidak diproyeksikan ulang dari master dan tidak ditimpa.

Pesan baru selalu Menunggu dengan sentAt/lastAttemptAt null. Tabel menampilkan
sentAt untuk Terkirim, strip untuk Menunggu, lastAttemptAt untuk Gagal bila ada.
Tidak ada timer pengiriman, update status manual, pengiriman ulang, scheduler,
WhatsApp/API/backend, halaman Pengingat baru, atau modal konfirmasi.
Dashboard tidak diubah; shared confirmations dan confirmationCounts siap dipakai
pada tahap sinkronisasi Dashboard berikutnya.

Validasi: lint/build lulus; pengujian fungsi/render mencakup statistik fixture,
filter gabungan, delivery timestamp, dua penerima, snapshot tetap setelah master/
jadwal berubah, deduplikasi commit ID sama, edit no-op vs edit berubah, penolakan
validasi/bentrok, pagination 10 baris, dua empty state dan route aktif. Interaksi
visual, keyboard dan screen reader langsung di browser belum diuji di sesi ini.
State tetap sementara selama sesi AdminLayout, reset saat logout/reload.

### Pengingat (simulasi frontend)

- `/admin/pengingat` menggunakan shared state `reminders` dan `reminderIssues` pada AdminDataProvider. Halaman memuat tiga statistik per penerima, filter periode/status/nama, tabel snapshot dan pagination 10 baris. Badge digunakan bersama Konfirmasi Jadwal.
- `src/utils/reminders.js` memusatkan aturan sementara H-1 pukul 12.00 Asia/Makassar, identitas pertemuan, penggantian pengingat Terjadwal, deduplikasi dan filter. Tujuh hari mencakup hari ini sampai enam hari berikutnya. Bulan Ini mengikuti kalender WITA. Waktu tabel merupakan rencana pengiriman; sentAt disimpan terpisah.
- Simpan jadwal berhasil memperbarui jadwal, konfirmasi dan pengingat dalam satu updater state. Tidak ada pembuatan data melalui effect. Edit tanpa perubahan tidak membuat pesan. Terjadwal mengikuti jadwal terbaru; Terkirim/Gagal dipertahankan beserta snapshot. Visit didukung tanpa mengubah aturan kapasitas.
- Jadwal bertanggal menggunakan tanggalnya; jadwal tanpa tanggal menggunakan satu pertemuan berikutnya berdasarkan hari. Tidak ada pembangkitan mingguan tanpa batas. Jika H-1 sudah lewat, jadwal tetap tersimpan, pengingat lama yang Terjadwal dilepas, dan alasan disimpan pada reminderIssues serta ditampilkan di halaman. Aturan susulan menunggu keputusan backend.
- `src/data/reminders.js` membuat 12 contoh pesan dari siswa/pengajar/jadwal yang sudah ada dengan tanggal pertemuan simulasi relatif terhadap hari WITA. Tidak mengubah jadwal master. Status tidak berubah otomatis saat waktu lewat. Data hilang ketika aplikasi dimuat ulang.
- Pengujian utility dengan Vite SSR/assert lulus: H-1 WITA, batas pergantian hari WITA, tambah pasangan pesan, edit/no-op, deduplikasi, pelestarian riwayat, Visit, cutoff lewat, filter periode dan pencarian. Lint dan build lulus. Pemeriksaan visual browser dan interaksi keyboard langsung belum dilakukan di lingkungan ini. Dashboard belum diubah; widget pengingat lamanya belum disinkronkan pada tahap ini.

### Sinkronisasi Dashboard Admin

Sebelumnya nama siswa/pengajar dan sebagian nama/kapasitas master studio telah diproyeksikan berdasarkan ID, tetapi statistik, daftar jadwal, Hal Urgent, pengingat dan penggunaan studio masih bersumber dari createDashboardData terpisah. Kalender/filter sudah interaktif tetapi membaca daftar tersebut.

Dashboard sekarang menggunakan data, studios, confirmations dan reminders dari AdminDataProvider. Tidak membuat data saat dibuka atau di-render. `src/utils/dashboard.js` berisi selector turunan tanpa state statistik tambahan. Tabel dibatasi empat sesi sesuai tampilan awal; kalender membaca jadwal bersama, mempertahankan filter instrumen dan menampilkan tanggal pilihan. Hari operasional Dashboard menggunakan Asia/Makassar. Jadwal bertanggal dihitung sesuai tanggal; fallback jadwal tanpa tanggal dihitung berdasarkan hari dan hanya tujuh hari berikutnya untuk statistik mendatang.

Widget kapasitas menggunakan slotUsage yang sama dengan validasi jadwal. Pilihan interval berasal dari capacitySlots dan interval jadwal hari ini, tanpa durasi baru. Seluruh studio master ditampilkan dengan scrolling internal. Kuota dummy menggambarkan penggunaan per interval (maksimum interval yang overlap), bukan penjumlahan seluruh siswa harian. Data ini masih simulasi; backend perlu menjadi sumber final okupansi dan penguncian slot. Tidak ada perubahan otomatis pada jadwal lama.

Hal Urgent memprioritaskan kegagalan konfirmasi/pengingat, lalu penuh, lalu ambang sementara 80%. Lihat Semua memperluas daftar dalam container yang sama. Riwayat menampilkan maksimal tiga aktivitas pengingat terbaru dengan badge bersama dan snapshot asli. Panah dan tautan menggunakan route yang ada; parameter date/period/studio diterima Jadwal Les, dan status=Gagal diterima Konfirmasi/Pengingat. Mengganti hari pada Jadwal Les melepaskan batas tanggal dari tautan Dashboard.

File: AdminDashboard.jsx, ScheduleCard.jsx, ScheduleCalendar.jsx, DashboardSummaryCards.jsx, utils/dashboard.js, layouts/admin.css; penyesuaian parameter navigasi minimal di LessonSchedules.jsx, ScheduleConfirmations.jsx dan Reminders.jsx. Desain dan validasi modal tidak diubah.

Pengujian Vite SSR/assert: jumlah sesi hari ini/mendatang, ID siswa unik, Visit, filter tanggal, slot kosong, kapasitas master terbaru, nama siswa/pengajar/studio terbaru tanpa mengubah instrumen lama, ambang urgent/penuh dan kegagalan, urutan pengingat, immutability, batas hari WITA, fallback mingguan, serta render Dashboard dan route tujuan. Lint/build lulus. Pengujian klik/keyboard dan perbandingan screenshot di browser belum dilakukan di lingkungan ini. Uji manual yang disarankan: tambah/edit sesi lalu kembali Dashboard; ubah master; pilih Besok/instrumen/tanggal kalender; ganti slot kapasitas; buka Lihat Semua dan tautan Gagal.

Integrasi backend nantinya diperlukan untuk data persisten, okupansi aktual per pertemuan, aturan jadwal berulang final, waktu operasional final, status pengiriman dan retry. Tidak ada scheduler, retry, API atau pengiriman WhatsApp dalam perubahan ini.

### Revisi Login dua role (riwayat simulasi, digantikan integrasi API di bawah)

- Login tetap menggunakan background asli, logo JPG asli, glassmorphism, stroke gradient dan tombol gradient. Subtitle dan seluruh instruksi berbahasa Indonesia. Radio native Admin/Pengajar ditambahkan; role awal Admin. Pergantian role menghapus username, password, ID, status tampil-password, pilihan ingat dan pesan validasi. Signup dihapus, diganti 'Kesulitan masuk? Hubungi admin.'
- Admin: username `admin`, password `Admin123!`. Checkbox hanya menyimpan username, tidak menyimpan password/sesi. Akun dummy pengajar berbasis password lama dihapus. Pengajar: ID accountId dari shared state teachers, misalnya PG001 (Ayu). Input di-trim dan dinormalisasi uppercase. Sesi menyimpan internal teacherId dan accountId yang sama dengan master, tanpa password.
- Pengelolaan sesi useState di App dipertahankan (tidak menambahkan AuthContext duplikat). AdminDataProvider dipindahkan dari AdminLayout ke App, sehingga semua route membaca satu state dan logout hanya menghapus user. Data master/jadwal/notifikasi bertahan saat logout dan navigasi, tetapi reset saat refresh halaman. Protected route yang ada dipertahankan dan halaman Login mengarahkan sesi aktif ke dashboard sesuai role. Placeholder Pengajar menampilkan nama terbaru berdasarkan teacherId dan tombol Keluar.
- Uji alur: masuk Admin, tambah pengajar pada Data Pengajar, catat ID yang dihasilkan (seed saat ini memiliki 11 pengajar, jadi ID berikutnya biasanya PG012), keluar, pilih Pengajar, masukkan ID tersebut tanpa refresh. Dashboard placeholder akan menampilkan nama pengajar. Tidak ada registrasi publik atau autentikasi produksi.
- Aksesibilitas: lang dokumen tetap id, fieldset/legend dan radio native, label input terhubung, helper/error melalui aria-describedby, aria-invalid, ringkasan error live region, fokus error, fokus role terlihat dan pengiriman form Enter. Eye toggle memiliki nama sesuai keadaan. Struktur responsif lama tetap digunakan: dua kolom desktop/tablet lebar, satu kolom pada <=760px; logo kecil di atas, margin 16px, padding disesuaikan pada <=360px, input 16px, tombol/radio min-height 44px, tinggi fleksibel dan scroll vertikal. Zoom tidak dinonaktifkan.
- File diubah: App.jsx, layouts/AdminLayout.jsx, pages/Login.jsx, pages/login.css, components/common/LoginField.jsx, services/auth.js, utils/validateLogin.js, data/accounts.js, routes/AppRoutes.jsx, pages/DashboardPlaceholder.jsx. Halaman Admin dan modalnya tidak didesain ulang.
- Pengujian Vite SSR/assert lulus: kredensial Admin valid/salah/kosong, penolakan akun pengajar-password lama, ID Pengajar valid/tidak ditemukan/kosong/trim/case, record pengajar tambahan, identitas sesi tanpa password, penolakan route tanpa sesi/beda role, markup radio dan penghapusan Signup, nama dan logout placeholder, render Dashboard Admin. Lint dan build lulus. Alur interaksi tambah-pengajar/logout/login secara end-to-end, keyboard/screen reader nyata, serta screenshot/overflow viewport 320/375/390/430/768/1024/1440 belum diuji langsung di browser; masih perlu verifikasi manual.
- Seluruh validasi dan protected route hanya simulasi frontend. ID PG mudah ditebak; mekanisme autentikasi Pengajar final dan otorisasi harus disepakati serta divalidasi backend. Tidak membuat API, token, database atau kredensial rahasia.

### Responsive seluruh frontend Admin

- Tambahan `src/responsive.css` dimuat setelah styling lama. Breakpoint: drawer di bawah 1024px; tabel menjadi kartu dan layout halaman ringkas di bawah 768px; modal satu kolom <=640px; statistik/filter satu kolom pada <375px. Desktop >=1024px mempertahankan aturan halaman yang ada. Utility Tailwind digunakan untuk wrapper navigasi (hidden/lg:block, flex, min-w-0, shrink-0).
- `AdminMobileNavigation.jsx` memakai Dialog Radix yang sudah tersedia melalui komposisi shadcn/ui: tombol hamburger, judul/deskripsi aksesibel, overlay lama, focus trap, Escape, penutupan overlay, scroll lock dan pengembalian fokus. Menggunakan AdminSidebar yang sama, bukan daftar menu baru. Drawer ditutup saat navigasi, logout atau beralih ke desktop. AdminLayout menambahkan wrapper sidebar desktop dan header mobile. AdminSidebar menerima callback penutupan opsional.
- `ResponsiveTable.jsx` mempertahankan satu markup/sumber data/handler. Di mobile setiap row tampil sebagai kartu, dengan label field visual, role tabel eksplisit dan header kolom tetap tersedia untuk screen reader. Tidak merender tabel desktop kedua atau tombol duplikat. Dipakai Jadwal Les, Siswa, Pengajar, Studio, Konfirmasi, Pengingat, dan tabel Dashboard. Informasi/aksi tetap tersedia; kapasitas Visit disembunyikan pada kartu mobile karena bukan studio fisik.
- Dashboard: grid vertikal pada mobile, statistik dua kolom bila cukup ruang, kalender touch-friendly, tautan dan filter touch target lebih besar, teks pengingat/urgent membungkus. Halaman master: toolbar vertikal/full-width, data panjang membungkus, tombol Detail/Edit memiliki label visual pada mobile. Konfirmasi/Pengingat: statistik vertikal, filter/search full-width, badge tetap tersedia.
- ScheduleFilters memakai ref/effect hanya untuk menggeser tab aktif dalam strip horizontal, tanpa mengubah hari atau state jadwal. Pagination tetap menggunakan jumlah data per halaman yang sama; tombol 44px dan navigasi dapat membungkus. Tidak ada perubahan validasi/simpan/shared state.
- Seluruh modal menggunakan class dasar bersama: margin horizontal 16px, max-height dynamic viewport, internal scrolling, satu kolom pada mobile, input/select 16px, tombol minimal 44px, detail list bertumpuk dan chip multi-select membungkus. Overlay #5666F1/10 blur10px dipertahankan. Toast root yang sama dibatasi lebar viewport dengan margin16px pada mobile. Login diperiksa dari struktur/CSS dan dipertahankan tanpa perubahan autentikasi/desain.
- File: main.jsx, responsive.css, AdminLayout.jsx, AdminSidebar.jsx, AdminMobileNavigation.jsx, ResponsiveTable.jsx, ScheduleFilters.jsx, ScheduleCard.jsx, LessonScheduleTable.jsx, StudentTable.jsx, TeacherTable.jsx, StudioTable.jsx, ConfirmationTable.jsx, Reminders.jsx, README.md.
- Pemeriksaan yang benar-benar dijalankan: lint/build; render Vite SSR tujuh route Admin dan Login; verifikasi semantic table/rowgroup/columnheader, label visual aria-hidden, satu tombol tanpa duplikasi dan handler aksi tetap sama. Semua lulus. Pemeriksaan kode menunjukkan aturan kartu/modal baru dibatasi media query; tidak ada regresi fungsional yang terdeteksi dalam pengujian tersebut.
- Belum melakukan pengujian visual browser, touch, keyboard, screen reader, dialog focus/scroll lock, keyboard virtual, atau pengukuran overflow nyata. Regresi visual desktop belum dapat dipastikan. Perlu uji manual 320x568, 375x667, 390x844, 430x932, 768x1024, 1024x768, 1280x720, 1440x900, 1920x1080. Pada setiap ukuran: buka/tutup drawer, filter dan tab aktif, pagination, seluruh Tambah/Detail/Edit, multi-select, Visit, toast; pastikan desktop sama, tidak ada page overflow, fokus kembali dan seluruh tombol bisa dijangkau saat keyboard virtual terbuka.

### UI polish: typography, motion dan loading

- Plus Jakarta Sans Latin WOFF2 disimpan di `src/assets/fonts/plus-jakarta-sans-latin.woff2` (27 KB), disertai `OFL-Plus-Jakarta-Sans.txt` dari Google Fonts (SIL OFL). `index.css` mendefinisikan @font-face rentang weight400-700, font-display:swap, --font-app dan token Tailwind --font-sans. Override Arial di Login, AdminLayout, modal dan inline toast dihapus; form mengikuti inherit. Teks statistik/waktu/kapasitas memakai tabular numbers. Tidak menambah dependency font atau request Google Fonts saat aplikasi dibuka.
- `polish.css` dimuat setelah responsive.css. Micro-interaction 180ms untuk button/menu/tab/role/input/filter. Hover hanya pada kontrol interaktif, bukan card noninteraktif. Modal masuk memakai opacity/scale .985 selama200ms. Primitive yang tetap mounted mendapat exit180ms; modal yang parent-nya langsung di-unmount tetap mengikuti lifecycle parent lama, tanpa delay simpan/penutupan palsu.
- Drawer yang root-nya tetap mounted memakai translateX/transition270ms, entry keyframe dan animation presence pada closed agar Radix menunggu penutupan sebelum melepas DOM. Overlay fade270ms. Closed drawer inert, aria-hidden dan pointer-events:none selama exit. Radix tetap menangani focus trap, Escape, scroll lock dan return focus. Sidebar desktop tidak dianimasikan. prefers-reduced-motion memendekkan motion menjadi .01ms, menonaktifkan putaran spinner dan pulse skeleton serta menghapus hover translate.
- `LoadingSpinner.jsx` memakai LoaderCircle dekoratif. Button reusable menerima loading/loadingText, disabled dan aria-busy; label idle/loading menempati grid sama agar lebar stabil. Login Admin memakai state submitting/finally yang sudah ada, ditambah ref lock terhadap double-submit dan status teks. Login Pengajar tetap synchronous tanpa spinner palsu. Simpan seluruh modal masih synchronous; guard, validasi, toast, waktu penutupan dan shared state sebelumnya tidak diubah. Saat integrasi API, hubungkan loading/loadingText pada tombol simpan hanya selama promise request nyata dan reset melalui finally.
- `PageLoader.jsx` menyiapkan 'Memuat aplikasi...' dengan warna tema; Suspense di App menyediakan fallback untuk resource asynchronous yang benar-benar suspend. Saat ini inisialisasi/session/data synchronous, sehingga fallback tidak ditampilkan dan tidak ada splash/delay navigasi.
- `DataLoadingBoundary.jsx` menyediakan SkeletonDashboard dan SkeletonTable responsive, status loading/error/success terpisah dari panjang data. `AdminPageData.jsx` pada AdminLayout membaca optional requestStates[route] dari context untuk tujuh halaman. Saat ini requestStates belum diisi karena tidak ada request; data dummy langsung tampil, termasuk empty state yang sudah ada. Integrasi backend nantinya mengisi {status:'loading'|'success'|'error',error} per request dan menyelesaikannya pada sukses/gagal. Loading tidak dipicu oleh navigasi/useEffect palsu. Tidak mengubah data atau menambahkan scheduler.
- File baru: polish.css, components/common/LoadingSpinner.jsx, PageLoader.jsx, DataLoadingBoundary.jsx, components/admin/AdminPageData.jsx dan aset font/lisensi. File diubah: index.css, main.jsx, App.jsx, layouts/AdminLayout.jsx dan admin.css, pages/Login.jsx dan login.css, components/ui/button.jsx, dialog.jsx, sonner.jsx, components/admin/AdminMobileNavigation.jsx, components/admin/schedules/addScheduleDialog.css, README.md.
- Pengujian dijalankan: npm run lint dan npm run build lulus (peringatan ukuran chunk >500KB masih ada). Vite SSR/assert memverifikasi pending button disabled/aria-busy, spinner dekoratif, skeleton Dashboard/tabel, error tanpa skeleton, empty success tanpa skeleton, PageLoader, tujuh route tanpa fake loading, konfigurasi reduced motion/drawer duration, signature WOFF2 dan lisensi. Build memaketkan font lokal dengan hash. Tidak ada backend/API/dependency baru.
- Belum diuji langsung di browser: slide/fade/exit timing dan focus return saat X/overlay/Escape/menu, desktop regression, overflow setelah font baru pada seluruh breakpoint, virtual keyboard, pembacaan live region screen reader, prefers-reduced-motion aktual dan toast/modal animation. Perlu verifikasi manual sebelum menyatakan tampilan visual bebas regresi. Tidak menggunakan setTimeout/setInterval untuk loading atau animasi.

### Dashboard Pengajar (frontend synchronous)

- Route /pengajar/dashboard kini menggunakan pages/pengajar/TeacherDashboard.jsx, bukan placeholder. Struktur: identitas/logo, tanggal WITA, h1, sapaan, ringkasan jumlah sesi, tombol Dengarkan/Hentikan, h2 daftar jadwal, article/h3/dl per sesi dan footer Keluar. Tidak menggunakan sidebar/layout Admin. CSS scoped teacher-* menggunakan font global Plus Jakarta Sans, body1.125rem, container1100px, dua kolom desktop dan satu kolom <768px; detail ditumpuk pada <375px untuk reflow.
- utils/teacherDashboard.js memfilter shared schedules dengan teacherId sesi, memakai schedulesOnDate yang sudah ada dan operationalDate Asia/Makassar. Tidak ada fixture baru atau perjanjian slot/enrollment backend baru. Nama master diproyeksikan oleh provider lama, instrumen tetap milik jadwal, Studio/Visit/catatan menggunakan data bersama. Selector tidak memutasi jadwal.
- services/speech.js adalah adapter Web Speech API. Builder teks terpisah dari playback. hooks/useTeacherSpeech.js hanya memulai suara atas tombol, lang id-ID, memilih suara Indonesia jika tersedia, mencegah antrean paralel, menyediakan penghentian dan membatalkan saat data ringkasan berubah atau halaman unmount/logout. Tidak ada suara otomatis/API eksternal. Ketersediaan suara Indonesia bergantung browser/perangkat. Teks jadwal tetap tersedia sepenuhnya, bukan digantikan suara.
- Aksesibilitas: lang dokumen id dipertahankan, title dan fokus h1 setelah Login; skip link, headingh1/h2/h3, main/header/section/article/footer, dl/dt/dd, ikon dekoratif, teks status jumlah singkat aria-live polite (off saat speech berjalan). Card tidak menjadi tombol/tidak diberi tabindex. Logout membatalkan speech sebelum mekanisme sesi lama; Login hanya ditambah fokus heading dan tabindex=-1 untuk pengembalian fokus, tidak mengubah autentikasi atau desain. Warna putih pada #5145EF dihitung6.09:1 dan pada tanggal #3822C6 9.49:1. Ini bukan klaim pemenuhan WCAG menyeluruh.
- LoadingSpinner reusable dipakai hanya saat optional requestStates['teacher-dashboard'].status=loading. Error terpisah dan Coba Lagi hanya muncul bila callback retry request nyata tersedia. Shared state synchronous sekarang langsung ditampilkan tanpa delay atau request palsu.
- File baru: utils/teacherDashboard.js, services/speech.js, hooks/useTeacherSpeech.js, components/teacher/TeacherScheduleCard.jsx, pages/pengajar/TeacherDashboard.jsx, pages/pengajar/teacherDashboard.css. File diubah: routes/AppRoutes.jsx, pages/Login.jsx (fokus heading), README.md.
- Pengujian Vite SSR/assert lulus: ID sesi dari loginTeacher; hanya jadwal sendiri, urutan jam, hari WITA dan fallback hari berulang, jumlah sesi, Studio/Visit/catatan, empty/loading/error/retry, perubahan data bersama, proteksi route tanpa sesi dan role Admin, immutability. Mock SpeechSynthesis lulus: unsupported, start/id-ID, stop idempotent, end dan error. npm run lint/build lulus; peringatan bundle >500KB tetap ada.
- Belum diuji langsung: NVDA/TalkBack/VoiceOver, suara Indonesia nyata, keyboard/fokus setelah login/logout/unmount, zoom200%, reflow320px dan visual desktop/tablet/mobile. Manual: PG001 (Ayu), PG002 (Budi, memiliki contoh Visit), ID pengajar baru tanpa jadwal, ubah jadwal/nama master melalui Admin lalu logout/login Pengajar tanpa refresh; uji tombol Dengarkan/Hentikan serta keluar saat suara berjalan. Seluruh akun/status masih simulasi, otorisasi server dan data API menunggu revisi backend. Worktree backend tetap dipertahankan tanpa perubahan. Tidak ada commit/push/merge.

### Integrasi autentikasi API lokal — 6 Desember 2026

Bagian ini menggantikan mekanisme login dummy yang dijelaskan pada riwayat implementasi sebelumnya. Lingkup integrasi hanya autentikasi; data master, jadwal, dashboard Admin, konfirmasi, dan pengingat masih menggunakan shared state dummy. Pengajar yang ditambahkan lewat form dummy belum menjadi akun backend. Tidak ada fallback login lokal jika API gagal.

- Backend worktree: `C:\Users\Hype\Downloads\sunarsanggita-backend-local\backend`, commit `55d6000`. Compose project `sunarsanggita-aulia-audit`: API localhost:3000, PostgreSQL lokal, migration deploy selesai, seed demo dijalankan hanya pada database baru project ini. WAHA dikosongkan dan diverifikasi nonaktif. Tidak mengubah source backend, menghapus volume, atau menggunakan VPS.
- `.env.example` menyediakan `VITE_API_BASE_URL=http://localhost:3000/api`; `.env.local` lokal diabaikan Git. Variabel VITE bukan tempat menyimpan secret. JWT_SECRET acak dibuat di proses setup dan diberikan ke container, tidak ditulis ke frontend atau dokumentasi.
- `services/api.js`: Axios dengan timeout, Bearer token dalam memori modul, serta invalidasi sesi pada 401 request terproteksi milik token saat ini. `services/auth.js`: POST /auth/login lalu GET /auth/me untuk memverifikasi profil, normalisasi ADMIN/PENGAJAR ke route, identitas UUID dan teacherId, serta pemetaan error 400/401/403/429/5xx/network/timeout. Detail error Axios yang dapat membawa payload kredensial tidak diteruskan ke UI/console.
- `hooks/useAuthSession.js` menggunakan state sesi App yang sudah ada, tanpa provider data duplikat. Logout membersihkan token/identitas saja. Masa sesi UI mengikuti exp JWT, diperiksa saat timer expiry atau tab kembali aktif; server tetap menjadi otoritas validasi token. Tidak ada refresh/logout endpoint yang diasumsikan. Refresh browser mengakhiri sesi karena token tidak dipersistenkan.
- Admin: username/password API, show/hide tetap, Ingat saya hanya menyimpan username. Pengajar: Kode Pengajar + PIN string enam digit; input password, inputMode numeric, tombol tampil/sembunyikan, helper dari admin. Kredensial demo lokal mengikuti API_CONTRACT.md dan prisma/seed.ts backend; tidak ditanam pada source aplikasi frontend.
- Aksesibilitas: h1/title “Masuk ke Akun”; fieldset/legend “Masuk sebagai” dan radio native tetap, input transparan mencakup seluruh area pilihan minimal 44px tinggi. Label, checked state, aria-invalid/describedby, error live region, status loading, focus indicator dan fokus heading setelah login/logout dipertahankan. Fokus field error diterapkan setelah render agar field sudah aktif kembali seusai request. Tombol tetap bernama “Masuk”, tanpa menambah kata “tombol”.
- Dashboard Pengajar untuk sesi API menampilkan nama profil backend dan pesan bahwa jadwal belum terintegrasi. Tidak memetakan UUID ke nama/kode dummy, tidak menampilkan jadwal dummy pengajar lain, dan tidak menyimpulkan bahwa tidak ada sesi les. Implementasi jadwal/speech shared state sebelumnya dipertahankan untuk tahap integrasi berikutnya.

Jalankan frontend pada terminal VS Code pertama:

```powershell
Set-Location C:\Users\Hype\Downloads\sunarsanggita-team\frontend
npm run dev
```

Container sudah berjalan detached. Lihat log backend pada terminal kedua tanpa mengubah environment atau membuat ulang container:

```powershell
Set-Location C:\Users\Hype\Downloads\sunarsanggita-backend-local\backend
docker logs --follow --tail 100 sunarsanggita-aulia-audit-api-1
```

Ctrl+C pada perintah logs hanya menghentikan tampilan log. Health check: `Invoke-RestMethod http://localhost:3000/api/health`. Jika kelak membuat ulang container, gunakan JWT_SECRET lokal yang valid dan konfigurasi WAHA kosong; jangan memakai nilai contoh secret untuk deployment.

Pengujian yang dilakukan:
- Health 200 dan CORS localhost:5173; Admin dan Pengajar demo login 200 + /auth/me 200 dengan identitas yang cocok; masing-masing kredensial salah ditolak 401. /me menolak token kosong/tidak valid dan JWT bertanda tangan yang kedaluwarsa (401). Runtime databaseHost=postgres, WAHA nonaktif. Percobaan login nyata dibatasi mengikuti rate limit lima percobaan/15 menit/IP.
- `node tests/authentication.test.mjs`: adapter Axios terisolasi tanpa jaringan menguji payload, PIN berawalan nol, profil UUID/role, metadata sesi tanpa secret, 400/401/403/429/5xx/network/timeout, fail-closed profil/token salah, invalidasi 401, logout, validasi kolom/PIN, dan penyimpanan username saja.
- Edge headless/CDP: Login Admin dan Pengajar nyata hingga dashboard/logout, nama profil backend, tanpa jadwal dummy pada sesi API, proteksi silang role dan kegagalan network melalui mode offline browser; fixture adapter untuk Pengajar, PIN/show-hide, lock submit ganda dan loading, error UI, sesi kedaluwarsa, fokus heading dan struktur accessibility tree. Fixture hanya ada pada proses pengujian, tidak menjadi fallback aplikasi.
- Pemeriksaan geometry/overflow dan radio minimal 44px pada 320, 375, 390, 430, 768, 1024 dan 1440px; input minimal 16px; screenshot Admin/Pengajar pada 320 dan 1440px. Ini tidak memverifikasi keyboard virtual Android atau TalkBack.
- Lint/build lulus; build masih memberi peringatan chunk >500kB yang sudah ada, bukan error. Tidak menambah dependency.

Belum diverifikasi langsung pada perangkat: TalkBack/NVDA/VoiceOver, eksplorasi sentuh Android, keyboard virtual, dan seluruh alur Login Pengajar nyata melalui perangkat. Ulangi pengujian Primo dengan kode/PIN akun demo backend lokal (ID PG001 dari master dummy tidak lagi dipakai untuk autentikasi). Pembacaan “Masuk, tombol” tetap perilaku semantik normal.

Tidak ditemukan ketidaksesuaian payload/response endpoint autentikasi terhadap kontrak dalam pengujian ini. Respons /auth/me memakai teacher.id/teacher.teacherCode, sedangkan login memakai user.teacherId/user.teacherCode; adapter menormalisasikan keduanya. Pengamanan produksi, kebijakan token/cookie, reset PIN, dan integrasi data fitur lain masih memerlukan tahap bersama backend berikutnya. Tidak melakukan commit, push, merge, atau integrasi WhatsApp.

### Integrasi tahap kedua: katalog API dan Data Studio — 6 Desember 2026

Bagian ini menggantikan status Data Studio sebagai simulasi pada catatan tahap sebelumnya. Integrasi autentikasi sebelumnya tetap dipertahankan.

Endpoint aktif (Axios dan token memori yang sama):
- GET /api/instruments: adapter katalog berisi UUID, nama dan isActive. Belum dihubungkan ke form Siswa/Pengajar/Jadwal.
- GET /api/branches: hanya dibaca untuk relasi internal Studio, tanpa menu, CRUD, atau dropdown Cabang.
- GET /api/studios dan GET /api/studios/:id: daftar serta record terbaru untuk modal Detail/Edit.
- POST /api/studios dan PATCH /api/studios/:id: simpan hanya melalui API, tanpa DELETE.

Saat pemeriksaan terdapat satu cabang aktif, Cabang Utama. Kebijakan sementara berada pada studioBranchPolicy di services/catalogs.js: hanya satu cabang aktif boleh dipilih otomatis. UUID selalu diambil dari API dan cabang aktif diperiksa ulang saat submit; tidak ditanam di source. Nol cabang, beberapa cabang, atau gagal memuat cabang membatasi Tambah saja. Daftar/Detail/Edit tetap berjalan. Kebijakan ini bukan keputusan bisnis final dan menunggu konfirmasi tim. Cabang tidak dibuat, diubah, atau dihapus dalam tahap ini.

Pemetaan dan validasi:
- API address dipetakan menjadi location untuk komponen visual lama; saat menyimpan dikembalikan sebagai address. Kapasitas dikirim sebagai number, ID tetap UUID backend.
- Nama 2–100 karakter, lokasi 10–500 karakter, kapasitas bilangan bulat positif yang dapat disimpan pada PostgreSQL Int. Guard Visit dari form sebelumnya dipertahankan.
- Edit hanya mengirim field name/address/maxCapacity yang berubah. branchId dan isActive yang tersimpan tidak ditimpa. Form lama tidak memiliki kontrol status, sehingga tidak ditambahkan kontrol baru. Create tidak mengirim isActive karena validator create tidak mendukung field tersebut.
- Tidak ada PATCH saat form tidak berubah. Referensi slot dan penghitungan kapasitas dummy tidak dipakai untuk memvalidasi Studio API; keputusan kapasitas berasal dari backend.
- Loading/error/empty dibedakan; submit memakai spinner, aria-busy dan lock untuk mencegah pengiriman ganda. Form tetap berisi input ketika gagal. Timeout/network saat menulis memberi pesan bahwa hasil belum dapat dipastikan dan pengguna perlu memeriksa daftar sebelum mencoba lagi. POST/PATCH tidak diulang otomatis.
- Sesudah respons simpan sukses, record kanonis API dimasukkan ke daftar lalu GET daftar dijalankan kembali. Jika refresh GET gagal, data terakhir dari API dapat tetap ditampilkan bersama error; tidak ada fallback dummy.
- Daftar Studio memakai state resource API tersendiri. AdminDataProvider tidak diganti dan tetap menyimpan simulasi untuk halaman lain. Tidak ada pemetaan dummy ID ke UUID, tidak ada sinkronisasi palsu ke Pengajar/Jadwal/Dashboard. Refresh memerlukan login kembali sesuai sesi memori; data Studio tetap tersimpan pada database.

File baru: services/catalogs.js, services/studios.js, hooks/useApiResource.js, components/admin/studios/StudioRequestState.jsx, StudioRecordDialog.jsx, tests/studios-api.test.mjs.
File diubah: pages/admin/Studios.jsx, components/admin/studios/AddStudioDialog.jsx, EditStudioDialog.jsx, DetailStudioDialog.jsx, StudioFormFields.jsx, StudioTable.jsx, README.md. Tidak ada dependency baru, perubahan desain CSS, source backend, schema, migration, konfigurasi Docker, atau branch backend.

Pengujian nyata menggunakan API/database lokal dan Edge headless:
- Membaca satu instrumen Piano, satu cabang aktif Cabang Utama, serta daftar Studio dari API. Detail memanggil endpoint UUID dan menampilkan alamat/kapasitas server.
- Membuat tepat satu data demo: Studio Demo Integrasi Tahap 2 20261206, lalu mengubahnya menjadi Studio Demo Integrasi Tahap 2 20261206 Revisi. UUID hasil server: 06ff72c2-7f03-455f-b39b-2bb7798dd1e2. Lokasi akhir: Alamat Demo Integrasi Lokal Tahap 2 Revisi. Kapasitas 9 -> 10 -> 7. Data ini sengaja dipertahankan untuk peninjauan lokal.
- Dua submit cepat menghasilkan satu POST. Edit tanpa perubahan menghasilkan nol PATCH; dua edit sungguhan mempertahankan UUID dan branchId. Nama duplikat pada lokasi berbeda ditolak backend dan input/modal tetap tersedia. Studio Utama tidak diubah.
- Search case-insensitive, empty hasil pencarian, statistik dinamis, Detail setelah refresh/login ulang, serta render halaman Admin lain lulus. Layout diperiksa pada 320, 390, 768, 1024 dan 1440px; modal mobile, label pada accessibility tree, Tab/focus trap, Escape/focus return diperiksa. Screenshot modal setelah animasi diperiksa. Login Admin dan Pengajar API serta logout tetap lulus.
- Fixture adapter tanpa request tulis nyata: 12 baris/pagination 10+2 dan reset halaman saat search, resource kosong, skeleton, error/retry daftar/detail, instrumen gagal tidak memblokir Studio, cabang nol/banyak/gagal, timeout tanpa retry POST, dan konflik kapasitas backend di bawah field.
- node tests/studios-api.test.mjs menguji mapping/payload, JWT header, UUID, kebijakan cabang, validasi, no-op PATCH, pelestarian branch/status, error, empty, tidak ada retry POST dan penolakan record dummy. node tests/authentication.test.mjs tetap dijalankan.
- npm run lint, npm run build dan git diff --check dijalankan pada pemeriksaan akhir. Peringatan bundle >500kB masih ada.
- Belum diuji langsung dengan TalkBack/NVDA/VoiceOver atau keyboard virtual Android. Konflik kapasitas 409 diuji melalui fixture; tidak membuat jadwal/slot baru untuk memaksakan konflik pada database.

Temuan kontrak/backend yang perlu ditinjau tim (tidak diperbaiki di backend):
1. API_CONTRACT.md belum mencantumkan /branches pada daftar resource dan contoh POST Studio tidak menyertakan branchId, padahal routes/index.ts serta validators/master.validator.ts:36 mewajibkan relasinya. Frontend mengikuti implementasi aktual.
2. Studio.name memiliki unique global pada schema.prisma; bukan kombinasi nama/lokasi seperti validasi dummy lama. Error 409 dipetakan ke Nama Studio. Keunikan tersebut mengikuti perbandingan database, bukan jaminan case-insensitive.
3. master.controller.ts:97–100 menolak kapasitas di bawah maksimum capacity semua slot yang tersimpan, tanpa memeriksa enrollment aktif/mendatang atau mengecualikan historis/batal. Frontend mengikuti hasil server dan tidak memakai kapasitas dummy sebagai pembanding. Aturan final perlu konfirmasi tim.
4. Validator kapasitas belum membatasi rentang PostgreSQL Int dan backend belum melarang nama Visit secara eksplisit. Frontend menjaga batas angka yang dapat disimpan dan guard Visit yang sudah ada.
5. Endpoint daftar mengembalikan array lengkap tanpa kontrak pagination/search server. Search/pagination sepuluh item tetap dilakukan frontend.

Data Cabang tidak disentuh. Backend worktree harus tetap bersih di 55d6000. Tidak melakukan commit/push/merge/deployment dan tidak melanjutkan integrasi domain lainnya. Pengelolaan multi-cabang, pilihan cabang eksplisit, dan integrasi katalog ke form domain lain menunggu persetujuan tahap berikutnya.

### Integrasi tahap ketiga: Data Pengajar — 6 Desember 2026

Tahap ini menggantikan sumber dummy pada halaman Data Pengajar saja. Integrasi Login dan Data Studio tetap dipertahankan. Endpoint: GET /api/teachers, GET /api/teachers/:id, POST /api/teachers, PATCH /api/teachers/:id. Katalog berasal dari GET /api/instruments dan GET /api/studios. Akses daftar/detail Pengajar hanya melalui route/sesi Admin; Dashboard Pengajar tidak meminta seluruh daftar Pengajar.

Pemetaan services/teachers.js menggunakan allowlist: UUID teacher.id sebagai id internal, user.id sebagai userId terpisah, user.name sebagai name, whatsapp string sebagai phone, teacherCode sebagai teacherCode/accountId untuk tampilan, dan nested instruments[].instrument serta studios[].studio sebagai nama/array UUID. teacher.isActive dan user.isActive dipertahankan; tabel menampilkan status gabungan dan detail menampilkan kedua status. Tidak ada PIN/passwordHash pada DTO master.

Payload Tambah hanya name, whatsapp, instrumentIds dan studioIds. Nomor 08/+62/62 dinormalisasi menjadi 62 diikuti digit sesuai validator backend, tanpa konversi number atau menghapus huruf secara diam-diam. Nama 2–100 karakter, pilihan minimal satu UUID aktif dan tidak duplikat. Pilihan menampilkan nama, mengirim UUID. MultiSelectField mendukung object {value,label} dan opsi string lama. Relasi tidak aktif yang sudah dimiliki tetap terlihat; tidak dihapus otomatis. Katalog wajib gagal dimuat membatasi simpan, tanpa fallback dummy.

Edit memakai GET record terbaru dan PATCH field yang berubah saja. Urutan pilihan yang berbeda dengan anggota sama bukan perubahan. UUID dan Teacher Code tidak berubah, tidak ada field PIN/password/email, tidak mengirim isActive secara otomatis. Tidak ada fitur Hapus, Nonaktifkan atau Reset PIN. Validasi jadwal dummy lama tidak digunakan untuk memutuskan perubahan relasi API.

Backend membuat teacherCode pada data.teacherCode dan PIN awal pada data.initialPin dalam respons POST. createTeacher memisahkan kredensial sementara dari DTO master. Teachers.jsx menyimpan kredensial hanya pada state lokal selama TeacherCredentialsDialog terbuka; penutupan mengosongkannya dan logout/expiry meng-unmount halaman. Respons sukses yang kehilangan kode/PIN menampilkan informasi belum lengkap dan melarang pengulangan pembuatan akun; tidak mencoba mengambil PIN lama melalui detail. Respons master yang tidak valid tidak dimasukkan sebagai record palsu.

Dialog menampilkan nama, kode, PIN awal yang diterima, peringatan untuk mencatat/memberikan secara aman, dan tombol Salin Kode Pengajar/Salin PIN. Clipboard hanya dipanggil atas tindakan pengguna; status salin tidak menyebut nilai kredensial. Tidak ada PIN pada toast, localStorage, sessionStorage, README, log atau shared state master. Tidak ada pengiriman WhatsApp. Tidak menambahkan mekanisme autentikasi/reset baru.

Loading/empty/error terpisah, skeleton daftar, GET retry, loading simpan/lock submit ganda, focus trap dan fokus heading/field error menggunakan komponen sebelumnya. Input dipertahankan ketika gagal. Timeout dan error server saat menulis memberi peringatan hasil belum dapat dipastikan dan tidak mengulang POST/PATCH otomatis. Sesudah sukses daftar memakai DTO API lalu disegarkan dengan GET. Data simulasi Pengajar di AdminDataProvider tetap terpisah untuk Jadwal/Dashboard dan tidak dipetakan ke UUID API.

File baru: services/teachers.js; components/admin/teachers/TeacherFormFields.jsx, TeacherCatalogState.jsx, TeacherRecordDialog.jsx, TeacherCredentialsDialog.jsx, teacherCredentialsDialog.css; tests/teachers-api.test.mjs.
File diubah: pages/admin/Teachers.jsx; components/admin/teachers/AddTeacherDialog.jsx, EditTeacherDialog.jsx, DetailTeacherDialog.jsx, TeacherTable.jsx; components/common/MultiSelectField.jsx; hooks/useApiResource.js (formatter error opsional); README.md. Tidak ada dependency baru atau perubahan source backend.

Data uji nyata yang dipertahankan di database development lokal:
- Tepat satu Pengajar dibuat: TEST Pengajar Integrasi Tahap 3, lalu nama menjadi TEST Pengajar Integrasi Tahap 3 Revisi.
- UUID Pengajar: a8095ca4-c933-4081-87f1-e9dcf5ada59b. Relasi akhir: satu instrumen Piano dan dua studio aktif. Kontak memakai nomor fiktif yang lolos validator. Teacher Code dan PIN tidak dicatat di laporan ini.
- Hanya record baru ini yang diedit. Tidak menghapus data uji/existing. Tidak mengubah Cabang, Instrumen, Studio, jadwal, schema, migration, source atau konfigurasi Docker backend.

Pengujian yang benar-benar dilakukan:
- Edge headless dengan API/database lokal: Login Admin, daftar/detail/status, katalog nyata (satu instrumen aktif dan dua studio aktif), validasi field/nomor, multi-studio, satu POST untuk submit ganda, serta dialog kredensial.
- Alur end-to-end: Admin membuat Pengajar, menerima kredensial sementara, menutup dialog, logout, Login memakai kredensial baru, nama profil sesuai, dan tidak menampilkan jadwal dummy pengajar lain. Setelah itu Admin mengedit hanya record baru, menguji no-op tanpa PATCH, perubahan nama/WhatsApp/relasi studio, serta persistensi setelah refresh/login ulang. Data Studio tetap dapat dimuat.
- Tombol salin diuji memakai adapter Clipboard pada browser pengujian, tanpa menulis PIN ke clipboard OS. Kegagalan penyalinan diuji dengan fixture. Clipboard native pada perangkat masih perlu pengujian manual.
- Fixture tanpa perubahan database: multi-instrumen/multi-studio, 12 baris dan pagination 10+2, reset pencarian, loading skeleton, empty, error/retry daftar/detail, katalog wajib gagal/kosong, timeout tanpa retry, initial PIN hilang, serta dialog dibersihkan saat sesi berakhir. Tidak membuat instrumen baru hanya untuk menguji multi-select.
- Pemeriksaan geometry pada 320, 390, 768, 1024 dan 1440px; ukuran modal Add/Detail/Edit/kredensial mobile, label/checked state pada accessibility tree, Tab/focus trap dan checkbox Space. Tidak menyimpan screenshot atau dump accessibility tree yang memuat kredensial.
- node tests/teachers-api.test.mjs, node tests/studios-api.test.mjs, node tests/authentication.test.mjs, npm run lint, npm run build dan git diff --check. Build tetap memberi peringatan bundle >500kB. TalkBack/NVDA/VoiceOver dan keyboard virtual Android belum diuji langsung.

Temuan untuk tim backend, tanpa memperbaiki source backend:
1. API_CONTRACT.md masih mencontohkan email/password dan belum mencantumkan studioIds untuk POST Pengajar. Validator aktual hanya memerlukan name, whatsapp, instrumentIds dan studioIds. Source aktual menjadi acuan integrasi.
2. Dokumentasi hak akses master menyebut Pengajar boleh membaca master, tetapi teachers memakai adminOnlyRead=true. Frontend tidak meminta daftar Pengajar melalui sesi Pengajar.
3. PATCH Pengajar memvalidasi keberadaan/keaktifan katalog dan mengganti relasi dalam transaksi, tetapi belum memeriksa dampak penghapusan instrumen/studio terhadap ScheduleSlot/RecurringSchedule yang masih berlaku. Tidak membuat aturan blokir baru memakai jadwal dummy. Pengujian perubahan relasi hanya pada akun baru tanpa jadwal.
4. Nama Pengajar dan nomor WhatsApp tidak memiliki aturan unik di schema/validator; field unik meliputi Teacher Code dan userId. Tidak mengarang penolakan duplikasi nama/nomor atau membuat record duplikat nyata untuk memaksakannya. Respons konflik ditangani secara umum dan diuji lewat fixture.
5. Kebijakan pemulihan saat respons pembuatan akun/kredensial hilang perlu ditentukan bersama backend. Frontend tidak melakukan POST ulang, mengambil PIN lama, atau menambahkan Reset PIN.

Masih belum diintegrasikan: Data Siswa/Wali, Jadwal, Dashboard Admin, data jadwal Dashboard Pengajar, Konfirmasi, Pengingat dan WhatsApp. Tidak mengintegrasikan Cabang. Backend tetap read-only di 55d6000; tidak ada commit, push, branch baru, merge, Pull Request atau deployment.


## Integrasi tahap 4 — Data Siswa dan Wali (lokal, backend fae8dfd)

Halaman Data Siswa menggunakan GET /api/students dan GET /api/students/:id; penyimpanan memakai POST /api/students dan PATCH /api/students/:id. Katalog instrumen menggunakan GET /api/instruments. Wali dikelola dari form Siswa menggunakan GET /api/guardians, GET /api/guardians/:id, dan POST /api/guardians. Tidak ada menu Wali baru, DELETE, atau perubahan data wali existing melalui PATCH bersama.

Data API disimpan terpisah dari simulasi AdminDataProvider. UUID, name, status, whatsapp, guardianId/guardian, serta instruments[].instrument/isPrimary dipetakan melalui adapter services/students.js dan services/guardians.js. Daftar memakai pencarian nama yang sudah ada dan pagination client 10 record karena endpoint saat ini mengembalikan array lengkap. Total Siswa dihitung dari daftar API. Error tidak pernah diganti dummy data.

Form mempertahankan satu instrumen utama. POST mengirim instrumentIds berisi satu UUID aktif. PATCH tidak mengirim instrumentIds jika pilihan tidak berubah. Siswa existing dengan beberapa instrumen menampilkan pilihan utama read-only dan seluruh instrumen pada Detail; perubahan nama/kontak tidak membuang instrumen tambahan. Pengelolaan multi-instrumen penuh ditunda. Field backend lain yang belum ada dalam UI (nickname, birthDate, address, notes) tidak dikirim ulang saat PATCH dan tetap dipertahankan server.

Kontak sendiri mewajibkan WhatsApp siswa dan guardianId null. Kontak Wali menyediakan pemilihan Wali existing atau pembuatan Wali baru (nama + WhatsApp), dengan WhatsApp siswa opsional. Normalisasi nomor menggunakan helper yang sudah dipakai Pengajar: 08/+62/62 menjadi string 62... sesuai validator. Nomor wali tidak disalin otomatis ke nomor siswa. Melepas wali mensyaratkan nomor siswa sendiri. Nama dan nomor Wali existing ditampilkan read-only; mengubah data bersama yang dapat memengaruhi siswa lain ditunda.

Pembuatan Wali dan Siswa merupakan dua request resmi terpisah, BUKAN transaksi atomik. Semua field divalidasi sebelum request pertama. Jika Wali berhasil dibuat, UUID langsung disimpan pada form dan daftar Wali lalu form beralih ke Wali existing, sebelum penyimpanan Siswa dicoba. Jika Siswa gagal, pesan menjelaskan keberhasilan sebagian; percobaan berikutnya menggunakan UUID Wali tersebut. Pembatalan tidak menghapus Wali. Tidak ada rollback DELETE, POST retry otomatis, atau pengulangan POST setelah timeout. Sebelum membuat Wali, daftar terbaru diperiksa untuk nomor yang sama; respons konflik 409 juga diperiksa ulang. Admin harus memilih tombol Gunakan Wali Ini secara eksplisit; nama/nomor Wali existing tidak diubah.

Status POST mengikuti default backend AKTIF. Form sebelumnya tidak memiliki pengaturan status, sehingga tahap ini tidak menambahkan aksi status/statusReason baru. Tabel dan Detail menampilkan sembilan enum backend melalui label teks. Detail memuat riwayat melalui GET /api/students/:id/status-history, termasuk alasan, admin, dan waktu Asia/Makassar. Riwayat kosong/error/loading dipisahkan dan GET dapat diulang.

File baru: services/students.js, services/guardians.js; components/admin/students/StudentFormFields.jsx, StudentEditorForm.jsx, StudentRecordDialog.jsx, StudentStatusHistory.jsx, studentApi.css; tests/students-api.test.mjs. File diubah: pages/admin/Students.jsx; components/admin/students/AddStudentDialog.jsx, EditStudentDialog.jsx, DetailStudentDialog.jsx, StudentFormInput.jsx, StudentTable.jsx; README.md. Axios, autentikasi, katalog, hook resource, Dialog, loading, tombol, toast, responsive table, dan pagination sebelumnya digunakan kembali. Tidak ada dependency baru.

Pengujian nyata pada database development lokal, WAHA nonaktif:
- Login Admin, GET Siswa/Wali/Instrumen, tiga alur Tambah Siswa (kontak sendiri, Wali existing, Wali baru), normalisasi nomor, no-op tanpa PATCH, edit nama dengan UUID tetap, pelepasan dan penetapan ulang Wali hanya pada data uji, serta backend/client menolak pelepasan Wali tanpa nomor siswa.
- Detail dan riwayat kosong, persistensi setelah refresh/login ulang, pencarian, modal Add/Detail/Edit pada 320/768/1440px, Escape/pengembalian fokus. Data master Wali existing tidak berubah. Login Pengajar tetap memakai Kode Pengajar + PIN; dashboard tetap tidak menampilkan jadwal dummy pengajar lain.
- Navigasi halaman Studio/Pengajar dan halaman Admin lain tanpa runtime exception. Pengujian hanya membuat tiga Siswa dan satu Wali, tanpa menghapus data.

Record uji yang dipertahankan untuk pembersihan terkontrol nanti:
- 4034bcd6-a716-420e-9b7b-6b7618945a17 — TEST Siswa Integrasi Tahap 4 Mandiri Revisi.
- a5961c7a-929b-41eb-b44c-12e0260fdc07 — TEST Siswa Integrasi Tahap 4 Wali Existing.
- 440d13ff-3034-4a7c-bb61-9664e0649113 — TEST Siswa Integrasi Tahap 4 Wali Baru.
- 6cfd3a22-709d-48bc-bcc5-247ad96d77e8 — TEST Wali Integrasi Tahap 4.

Fixture service dan Edge headless tanpa perubahan database menguji: nested DTO, GET riwayat berisi data, instrumen tambahan/inaktif tersimpan, patch minimal dan no-op, validasi, duplikasi Wali serta race 409, keberhasilan sebagian dan penggunaan UUID saat retry, timeout tanpa POST ulang, skeleton, empty/error/network/401, retry GET daftar/detail, katalog gagal/kosong, 12 record dan pagination, reset pencarian, loading/button disabled/double submit, radio keyboard ArrowRight/checked accessibility tree, Tab/focus trap, serta geometry modal pada 320/375/390/430/768/1024/1440px. Centang pilihan kontak dekoratif dikecualikan dari accessible name. Screenshot mobile diperiksa. TalkBack/NVDA/VoiceOver, keyboard virtual perangkat, dan touch native masih perlu pengujian manual. Pengelolaan status dan edit Wali bersama tidak diuji sebagai aksi karena tidak ditambahkan ke UI.

Temuan/keterbatasan backend untuk ditinjau tim: belum ada endpoint resmi atomik Wali+Siswa; nomor WhatsApp Wali unik sehingga reuse eksplisit diperlukan; PATCH instrumentIds mengganti seluruh relasi, sehingga form multi-instrumen dibatasi read-only; endpoint daftar saat ini tidak menyediakan pagination server untuk master Siswa/Wali. Dokumentasi master backend masih memuat contoh Studio/Pengajar yang tertinggal dari validator. Tidak mengaudit ulang atau memperbaiki Jadwal/Notifikasi pada tahap ini.

Tetap belum diintegrasikan: Manajemen Jadwal Les, Dashboard Admin, data jadwal Dashboard Pengajar, Konfirmasi, Pengingat, WhatsApp, dan AI. Data simulasi halaman-halaman tersebut dipertahankan tanpa relasi palsu ke UUID API. Source/config backend read-only dan harus tetap bersih pada fae8dfd. Tidak ada commit, push, merge, branch baru, migration, perubahan Docker, atau deployment.


## Integrasi tahap 5A — Daftar dan Detail Jadwal Les, read-only (backend fae8dfd)

Halaman Manajemen Jadwal Les kini membaca GET /api/schedules, GET /api/schedules/:id, GET /api/schedules/:id/history, dan GET /api/capacity/studios. Filter master menggunakan service GET Pengajar/Studio/Instrumen yang sudah ada. Tidak ada request Siswa per baris; nama siswa berasal dari enrollment pada detail slot. Tidak ada POST/PATCH/DELETE Jadwal, pembatalan, replacement, pola berulang, atau handler commitScheduleChange simulasi. Login tidak berubah.

Representasi sementara yang perlu disepakati tim: satu baris tabel per Enrollment, dengan enrollmentId sebagai identifier baris dan scheduleId terpisah untuk detail slot bersama. Slot tanpa enrollment tampil sebagai baris slot dengan studentId/enrollmentId null, bukan siswa palsu. Enrollment dibatalkan tetap tampil dengan status teks. Kegagalan detail menghasilkan baris slot berlabel data siswa belum berhasil dimuat; tidak disembunyikan atau diganti dummy. Detail menjelaskan status slot, status enrollment terpilih, jumlah enrollment bersama, tanggal/jam/durasi WITA, instrumen, pengajar, Studio/Visit dan catatannya, kapasitas kelas, serta riwayat perubahan sederhana. Penggantian siswa dan perubahan slot bersama tetap ditunda.

Periode default adalah Senin–Minggu berjalan berdasarkan Asia/Makassar. Kontrol tanggal acuan/minggu sebelumnya/berikutnya memperjelas cakupan. Tautan date memakai satu hari WITA dan period=upcoming memakai tujuh hari sesudah hari ini. Query from/to memakai 00:00:00+08:00 sampai 23:59:59.999+08:00; cakupan backend berdasarkan waktu MULAI, bukan seluruh sesi yang overlap. Hari di tab, instrumen UUID, Visit, dan pencarian nama siswa/pengajar difilter client-side. TeacherId dan UUID studio fisik difilter server. Parameter query yang tidak didukung tidak dikirim. Identifier simulasi dari tautan tidak dipetakan ke UUID API. Pagination tetap enam baris, dilakukan setelah pemetaan dan filter; informasi jumlah diberi label baris dalam periode ini, bukan jumlah seluruh database.

Empat card existing dihitung dari slot unik hasil GET dalam periode dan filter server (Pengajar/Studio fisik), mencakup semua status termasuk pembatalan. Total Jadwal=jumlah slot dalam cakupan; Hari Ini=tanggal mulai WITA hari ini; Mendatang=tanggal mulai setelah hari ini dalam cakupan; Visit=slot Visit dalam cakupan. Bukan enrollment atau siswa unik. Filter client hanya mengubah tabel. Keterangan ini ditampilkan pada halaman agar angka periode tidak disalahartikan sebagai statistik global/aktif saja. Statistik Dashboard tidak diubah.

Strategi N+1: reader milik halaman/sesi aktif, tidak global atau persisten. Maksimal tiga request reader berjalan bersamaan. Detail otomatis dibatasi 60 slot per cakupan; sisanya tetap terlihat dengan keterangan dan bisa dibuka manual. Untuk S slot, siklus tanpa cache membutuhkan 1 GET daftar + min(S,60) GET detail, ditambah tiga GET katalog. Kapasitas hanya diminta untuk interval unik pada enam baris halaman yang sedang terlihat (maksimal enam query per halaman), bukan seluruh slot. Dua enrollment dalam slot yang sama dan beberapa studio pada interval yang sama berbagi request/cache. Modal memanfaatkan detail cached; riwayat satu GET saat pertama dibuka. Kegagalan GET tidak disimpan dalam cache. Retry detail sebagian hanya memuat detail gagal; tidak mengulang detail berhasil. Tidak ada polling.

Cache LRU maksimal 128 entry, TTL 60 detik tanpa timer background. Reader dibersihkan ketika halaman dilepas/logout; sesi lain membuat reader baru. Request identik in-flight dideduplikasi dengan subscriber terpisah; membatalkan satu consumer tidak membatalkan consumer lain. Request dibatalkan ketika seluruh consumer dilepas, filter berubah, atau halaman ditutup. Antrean yang dibatalkan tidak dikirim. Tombol Muat ulang jadwal membersihkan cache untuk GET terbaru. UpdatedAt list dibandingkan dengan detail cached. Error 401/403 tidak dianggap empty/dummy.

Kapasitas kelas: jumlah enrollment bukan DIBATALKAN dibanding ScheduleSlot.capacity. Sisa kelas dihitung terpisah dan tidak dianggap sisa fisik studio. Kapasitas fisik berasal dari endpoint kapasitas dengan date/startTime saja, pada bucket 30 menit yang memuat awal sesi; tanggal dan interval tercantum. Jika kelas berdurasi lebih panjang, satu bucket ini tidak menyatakan seluruh sesi tersedia. Tidak mengirim endTime/excludeScheduleId yang tidak didukung. Response mencakup jadwal sendiri dan jadwal lain. Visit tidak memicu GET kapasitas fisik. Studio tidak aktif yang tidak ada pada response ditandai informasi penggunaan belum tersedia, tidak direka. Validasi akhir penyimpanan tetap untuk backend pada tahap berikutnya.

Tombol Tambah/Edit existing tetap terlihat, termasuk Edit dari Detail. Keduanya membuka dialog informasi dengan tombol Tutup saja: penyimpanan belum terintegrasi pada tahap 5A. Tidak membuka form dummy, menyimpan simulasi, memanggil endpoint mutation, atau menampilkan toast sukses palsu. Dashboard Admin/Pengajar, Konfirmasi, dan Pengingat tetap memakai sumber simulasi terpisah sampai tahap integrasinya.

File baru: services/schedules.js, services/scheduleReader.js; utils/scheduleDates.js; components/admin/schedules/ApiScheduleCapacity.jsx, ScheduleHistory.jsx, ScheduleReadOnlyNotice.jsx; pages/admin/scheduleApi.css; tests/schedules-api.test.mjs. File diubah: pages/admin/LessonSchedules.jsx; components/admin/schedules/LessonScheduleTable.jsx, ScheduleFilters.jsx, DetailScheduleDialog.jsx; README.md. File form Add/Edit lama dan utility simulasi tetap tersedia tetapi tidak dipakai halaman Jadwal API. Tidak ada dependency baru.

Pengujian nyata: Login Admin/Pengajar existing, GET daftar mingguan yang kosong, empat statistik nol dan empty state tanpa dummy, GET kapasitas dua studio, dialog Tambah tanpa form simpan, fokus kembali, geometry 320/768/1440px, regression daftar Studio/Pengajar/Siswa, dan logout. Database lokal tidak memiliki slot/enrollment, sehingga detail berisi siswa dan riwayat berisi perubahan diuji memakai fixture, tanpa membuat jadwal percobaan. Tidak ada mutation selain POST autentikasi yang tidak membuat data master.

Fixture service/browser tanpa perubahan database: satu/banyak/tanpa enrollment, ID baris dan slot terpisah, status konfirmasi/cancel, slot bersama, statistik slot unik, Visit/catatan, class capacity berbeda dari studio fisik, cache detail/kapasitas, batas concurrency tiga request dan prefetch 60, kegagalan sebagian/detail/retry, loading skeleton, empty/error/network/401, pagination/search dan query whitelist, timezone perangkat UTC/America/Los_Angeles/Asia/Jakarta dan jadwal tengah malam WITA, pembatalan scope/consumer, no mutation pada Tambah/Edit termasuk dari Detail, AX dialog, Tab/focus trap/Escape, dan geometry 320/375/390/430/768/1024/1440px. Screenshot Detail mobile diperiksa. TalkBack/NVDA/VoiceOver dan keyboard virtual/touch perangkat nyata masih perlu diuji manual.

Temuan backend yang tetap dicatat: N+1 karena daftar tidak memuat enrollment/student; pagination/filter master lengkap dan agregat statistik global belum tersedia; preview kapasitas hanya satu bucket tanpa pengecualian slot Edit; penggantian siswa langsung/atomik belum ada; risiko notifikasi setelah commit PATCH serta validasi instrumen seluruh enrollment dan pembatalan pengingat menunggu tindak lanjut backend. Tidak memperbaiki atau menguji mutation masalah tersebut pada tahap 5A. Source/config backend harus tetap bersih pada fae8dfd, tanpa commit/push/merge/deployment.

## Integrasi tahap 5B — Tambah satu sesi dan satu enrollment (backend fae8dfd)

Bagian ini memperbarui batasan Tambah pada catatan historis tahap 5A di atas. Tombol Tambah kini membuka form API; Edit tetap hanya menampilkan penjelasan belum terintegrasi, tanpa mutation. Tidak mengintegrasikan pembatalan, penggantian siswa, recurring/replacement, Dashboard, Konfirmasi, Pengingat, WhatsApp atau AI. Data simulasi pada halaman lain dan seluruh hasil integrasi master/login dipertahankan.

Penyimpanan memakai satu POST /api/schedules/with-enrollment. Payload berisi studentId, instrumentId utama, teacherId profil Teacher (bukan User), startsAt/endsAt ISO dengan offset +08:00, locationType, studioId, capacity, enrollmentType; VISIT mengirim studioId null, visitAddress 10–500 karakter dan visitNotes maksimal 1.000 karakter/null. STUDIO tidak mengirim field Visit. Tidak ada POST slot/enrollment terpisah atau handler konfirmasi/pengingat dummy.

Katalog memakai GET Siswa/Pengajar/Instrumen/Studio existing dan UUID backend. Sesuai service aktual, NONAKTIF, BERHENTI dan TIDAK_LANJUT dikecualikan dari pilihan siswa; frontend tidak menambahkan aturan harus AKTIF saja. Instrumen utama isPrimary terisi read-only dan UUID dikirim eksplisit agar sesuai tampilan. GET detail siswa sebelum POST memeriksa bahwa instrumen utama/status/kontak belum berubah. Pengajar aktif difilter berdasarkan relasi instrumen dan UUID profil; Studio aktif difilter berdasarkan penempatan pengajar. Pilihan yang tidak lagi sesuai dibersihkan. Error/katalog wajib belum berhasil dimuat menonaktifkan penyimpanan, tanpa fallback dummy.

Tanggal konkret dan hari ditampilkan dalam Asia/Makassar. Pilihan jam memakai interval 30 menit sepanjang 24 jam, tanpa menjadikan jam operasional simulasi sebagai aturan backend. Akhir sesi dihitung dari tanggal/jam/durasi dan tetap benar melewati tengah malam, independen timezone perangkat. Konfigurasi sementara terpusat di services/scheduleCreation.js: durasi 30/60/90/120 menit sesuai runtime lokal, kapasitas kelas 1 dan enrollmentType REGULER untuk satu siswa/sesi. Belum ada endpoint publik konfigurasi durasi. Kapasitas kelas 1 dan alur reguler ini belum merupakan keputusan final kelas kelompok.

Preview fisik GET /api/capacity/studios mengambil seluruh bucket 30 menit sepanjang sesi, maksimal empat bucket, deduplikasi/cache reader existing dan concurrency maksimum tiga. Setiap bucket diberi tanggal/jam WITA serta kuota fisik Studio. Visit tidak meminta kapasitas fisik. Preview tidak menjamin transaksi berikutnya berhasil; backend memvalidasi ulang overlap siswa/pengajar, kapasitas, instrumen, penempatan dan lokasi secara final.

Form mengunci submit dengan ref dan button loading sampai proses selesai, mempertahankan input pada penolakan, dan tidak mengulang POST otomatis. Timeout/network setelah POST, HTTP 5xx, atau response sukses yang tidak sesuai diperlakukan sebagai hasil belum pasti. Form mengunci simpan ulang dan menyediakan pemeriksaan GET daftar/detail langsung tanpa cache; sesi cocok dapat dibuka tanpa POST baru. Jika belum ditemukan, UI menjelaskan bahwa itu belum membuktikan kegagalan; hanya persetujuan eksplisit Admin setelah memeriksa yang membuka percobaan simpan manual berikutnya. Backend belum menyediakan idempotency key/reconciliation operasi, sehingga kondisi jaringan tetap memerlukan pemeriksaan manual.

Sukses mengambil scheduleId/enrollmentId asli, menghapus cache detail/daftar/kapasitas reader, GET detail terbaru dan GET ulang daftar. _count pada response create tidak digunakan karena dapat masih nol sebelum enrollment; statistik menghitung slot unik. Kegagalan GET setelah transaksi tidak memicu POST ulang dan tidak dianggap transaksi gagal. Banner tanggal dan tombol Lihat Jadwal menghapus filter lain agar sesi di luar cakupan dapat ditemukan. Sukses simpan tidak menyatakan WhatsApp terkirim dan tidak memproses antrean notifikasi.

File tahap 5B: services/scheduleCreation.js; components/admin/schedules/AddScheduleDialog.jsx, ScheduleCreationCapacity.jsx, ScheduleReadOnlyNotice.jsx; pages/admin/LessonSchedules.jsx, scheduleCreation.css; tests/schedule-creation.test.mjs; README.md. Tidak mengubah service autentikasi/master/backend, schema, migration, Docker atau dependency.

Pengujian nyata melalui form frontend pada database development lokal, tanpa perubahan master:

| Lokasi | Tanggal/jam WITA | Siswa percobaan | scheduleId | enrollmentId |
| --- | --- | --- | --- | --- |
| Studio Utama | 15 Des 2026, 08:00–09:00 | TEST Siswa Integrasi Tahap 4 Mandiri Revisi | 5659a0c0-aea7-455b-afe9-d17b37374b80 | d8140f13-2e42-4ce4-a299-e686150cb755 |
| Visit, alamat fiktif bertanda TEST | 15 Des 2026, 10:00–11:00 | TEST Siswa Integrasi Tahap 4 Wali Baru | 0a12e767-c65d-4133-8d6c-b73793280410 | 3cae0c64-a901-4a7e-bb7f-d740ed0c8211 |

Kedua sesi menggunakan TEST Pengajar Integrasi Tahap 3 Revisi dan Piano dari API. Data uji sengaja dipertahankan untuk pembersihan terkontrol tim, tidak dihapus otomatis. Detail nama/UUID/Visit/catatan/jam, statistik dua slot, persistensi setelah refresh/login ulang, penolakan bentrok siswa dan pengajar 409, Login/Logout Admin/Pengajar, protected route, serta regression daftar Studio/Pengajar/Siswa diuji di Edge headless. Antrean diverifikasi melalui GET resmi: 4 KONFIRMASI dan 20 PENGINGAT, seluruh 24 TERJADWAL, channel IN_APP, sentAt null. WAHA URL/key/HMAC kosong; tidak ada request process/retry/pengiriman.

Fixture service dan browser menguji empat durasi, batas tengah malam WITA dengan timezone perangkat berbeda, invalid form tanpa request, perubahan instrumen utama sebelum POST, UUID profil/relasi/katalog aktif, Visit dan penghapusan field kondisional, preview empat bucket dan deduplikasi/concurrency tiga, katalog gagal/kosong, submit ganda menjadi satu POST, input tetap pada error 400/403/409/500, 401 mengakhiri sesi, 429, network/timeout tanpa retry, response sukses malformed, dan rekonsiliasi GET dengan/tanpa hasil. Kapasitas penuh hanya diuji fixture; tidak memenuhi studio nyata dengan record tambahan. Accessibility tree dialog/label, Tab/focus trap, fokus kembali dan geometry modal pada 320/375/390/430/768/1024/1440px diperiksa; screenshot mobile juga diperiksa. TalkBack/NVDA/VoiceOver, date picker/touch/keyboard virtual perangkat nyata dan zoom manual tetap perlu pengujian terpisah. Tidak mengklaim kepatuhan WCAG menyeluruh.

Temuan/keputusan tim: response create _count enrollment dapat belum mutakhir; runtime durasi belum tersedia melalui endpoint konfigurasi; belum ada idempotency key untuk retry aman setelah hasil tidak pasti; preview kapasitas masih per bucket tanpa endTime/excludeScheduleId sehingga beberapa GET diperlukan. Masalah PATCH/notifikasi dari audit sebelumnya tetap ditunda dan tidak diperbaiki melalui frontend tahap ini. Backend wajib tetap bersih pada fae8dfd. Tidak ada commit, push, merge atau deployment.

## Tahap 5B.1 — Kapasitas sesi bersama dan enrollment tambahan

Bagian ini menggantikan batas kapasitas kelas 1 sementara pada tahap 5B. Form kini meminta Kapasitas Sesi berupa bilangan bulat positif. Kapasitas tidak otomatis disamakan dengan Studio.maxCapacity. Untuk Studio, backend membatasi capacity <= maxCapacity; untuk Visit, Joi tidak menetapkan maksimum bisnis eksplisit. Frontend membatasi nilai pada rentang penyimpanan Prisma/PostgreSQL Int (maksimum teknis 2147483647), bukan menetapkan kapasitas bisnis Visit baru. Tim perlu menyepakati batas bisnis Visit dan menambah validasi rentang yang eksplisit di backend bila diperlukan.

Pendekatan yang dipilih adalah alternatif bertahap yang disetujui scope: buat sesi dan satu siswa pertama, lalu Tambah Siswa ke Sesi melalui Detail satu per satu. Tidak ada batch studentIds/multi-select yang mengesankan seluruh siswa disimpan atomik. Alasannya: with-enrollment hanya menerima satu studentId; penambahan berikutnya memakai endpoint terpisah dengan aturan status lebih ketat; belum ada idempotency key untuk retry jaringan yang aman. Jumlah siswa awal dipilih/kapasitas ditampilkan pada form. Di Detail, tiap tindakan memilih satu siswa tambahan dibandingkan sisa tempat dan menampilkan seluruh enrollment yang sudah tersimpan. Beberapa siswa dapat mengikuti satu sesi melalui beberapa tindakan terkontrol.

POST /api/schedules/with-enrollment menyimpan sesi dan enrollment pertama dalam satu transaksi Serializable bersama antrean notifikasi. POST /api/schedules/:id/enrollments menerima hanya { studentId, type: REGULER }, bukan enrollmentType atau array studentIds; setiap request enrollment dan notifikasinya atomik sendiri. Seluruh proses sesi bersama bukan satu transaksi atomik. Tidak membuat slot terpisah, tidak mengubah waktu/pengajar/lokasi/instrumen, tidak membatalkan/menghapus sebagai rollback, dan tidak memanggil handler notifikasi simulasi.

Audit kontrak aktual backend fae8dfd:

| Bagian | Implementasi aktual |
| --- | --- |
| Capacity | Joi integer positive, minimum 1, tanpa .max eksplisit; Studio dibatasi maxCapacity oleh service. Prisma Int dipakai untuk penyimpanan. |
| Siswa pertama | with-enrollment mengecualikan NONAKTIF, BERHENTI, TIDAK_LANJUT, dengan instrumentId opsional/derivasi utama. UI tetap mengirim UUID instrumen utama secara eksplisit. |
| Siswa tambahan | enroll hanya menerima siswa AKTIF dan slot DIBUKA, kontak WhatsApp tersedia, serta relasi instrumen sesi pada siswa. Instrumen tambahan existing juga sah; UI memprioritaskan instrumen utama dan memberi label jika instrumen sesi adalah instrumen tambahan, tanpa mengubah Data Siswa. |
| Duplikasi | Unique scheduleId/studentId dan pengecekan enrollment aktif. Backend dapat mengaktifkan kembali enrollment DIBATALKAN; UI tahap ini sengaja tidak menawarkan reaktivasi tersebut. |
| Bentrok | assertStudentsAvailable memeriksa enrollment aktif pada slot DIBUKA/DITUTUP yang overlap, dengan pengecualian sesi target saat enrollment tambahan. |
| Kuota kelas | Menghitung enrollment selain DIBATALKAN; menolak jika jumlah mencapai capacity. remainingCapacity adalah sisa kelas, bukan fisik Studio. |
| Kuota fisik | Menghitung enrollment aktif seluruh slot Studio overlap pada setiap bucket 30 menit. Kapasitas yang direncanakan tidak dianggap sudah terpakai. Visit melewati pengecekan fisik Studio. |
| Notifikasi | Enrollment baru memanggil queueEnrollmentNotifications dalam transaksi: konfirmasi ke kontak siswa/wali dan pengajar, ditambah pengingat berdasarkan offset runtime yang masih mendatang. Tidak mengirim pesan dari form. |

Referensi read-only: backend/src/validators/schedule.validator.ts:27–62,99–103; backend/src/services/schedule.service.ts:110–218,644–775; backend/prisma/schema.prisma:165–190,246–260. Enrollment tambahan tidak memanggil assertScheduleIsValid secara penuh: status/keahlian/penempatan pengajar yang diubah di master setelah sesi dibuat belum divalidasi ulang oleh alur ini. Perbedaan status siswa awal/tambahan perlu konfirmasi aturan bisnis tim; frontend mengikuti perbedaan aktual, bukan mengarang penyamaan status.

Sebelum POST enrollment tambahan, frontend membaca detail slot langsung tanpa cache dan membaca siswa terbaru. Perubahan identitas sesi, waktu, pengajar, lokasi, kapasitas atau status memerlukan pemeriksaan ulang Detail. Enrollment aktif yang sudah ditemukan melalui GET ditampilkan sebagai kondisi terdaftar tanpa POST baru. Siswa pernah dibatalkan, tidak Aktif, tidak memiliki instrumen/kontak, atau kelas tidak tersedia tidak dikirim. Validasi final bentrok dan fisik Studio tetap milik backend.

Jika enrollment tambahan ditolak, sesi awal dan siswa yang sudah terdaftar tetap ada; pilihan/input dan pesan error dipertahankan. Timeout/network/HTTP 5xx atau response tidak sesuai menghentikan mutation dan mengunci submit. Tombol Periksa Status Pendaftaran memakai GET tanpa cache; jika ditemukan, UI memperbarui roster tanpa POST ulang. Jika belum terdaftar saat GET dan sesi masih DIBUKA/tersedia, Admin dapat mengizinkan percobaan ulang manual; ketidakadaan saat GET bukan jaminan transaksi lama gagal. Tidak ada retry otomatis. Ref mengunci double submission dan aria-busy/status menjelaskan proses. Setiap keberhasilan menghapus cache reader, memuat ulang detail dan daftar, lalu memfokuskan heading roster terbaru; pesan sukses tidak menyatakan WhatsApp terkirim.

Detail menampilkan semua enrollment beserta status, jumlah aktif/kapasitas/sisa kelas, serta aksi Tambah Siswa ke Sesi. Pilihan mengecualikan siswa yang sudah tercatat termasuk DIBATALKAN, menjaga tahap ini tanpa fitur reaktivasi/pindah/hapus. Tabel tetap satu baris per enrollment, dengan enrollmentId berbeda dan scheduleId sama. Statistik tetap slot unik. Form Edit, pola berulang, replacement dan pemindahan individual tidak diaktifkan.

Data uji baru lokal yang dipertahankan:

- Schedule ID: 556252a6-3ff3-4a5c-ae9d-a2e10380cd00, Studio Utama, 15 Desember 2026 pukul 08:00–09:00 WITA, Pengajar Demo, Piano, kapasitas sesi 2.
- Enrollment awal: 924f51ef-a474-4133-9c38-af52a98ee6d4, TEST Siswa Integrasi Tahap 4 Wali Existing.
- Enrollment tambahan: 82e2602c-d1ae-49a1-8489-8a5421a366ea, TEST Siswa Integrasi Tahap 4 Wali Baru.
- Tidak mengubah atau menghapus dua sesi dan enrollment tahap 5B. Data master existing juga tidak diubah.

Pengujian nyata Edge headless: create capacity 2 + satu enrollment pertama, penambahan siswa kedua lewat Detail, bentrok siswa 409, duplikasi 409, penuh kelas 409, roster, fokus ke heading roster, refresh/login ulang, regression daftar Studio/Pengajar/Siswa dan logout. Empat baris enrollment mewakili tiga slot, bukan empat sesi. Preview fisik Studio Utama menunjukkan 3/6 karena satu siswa sesi lama ditambah dua siswa sesi baru, bukan menghitung kapasitas rencana sebagai pemakaian. GET /api/notifications untuk sesi baru menghasilkan 24 antrean: 4 KONFIRMASI dan 20 PENGINGAT, semuanya TERJADWAL/IN_APP/sentAt null. Total antrean database menjadi 48. Tidak memanggil process/retry atau mengaktifkan WAHA. GET /api/schedules/recurring berhasil, hasil kosong; tidak menjalankan mutation recurring.

Fixture service/browser: kapasitas kosong/nol/negatif/desimal/melebihi Studio/Int, Visit tanpa batas fisik Studio, primary/secondary relation, status AKTIF khusus tambahan, duplikasi/reaktivasi tidak ditawarkan, sesi berubah/tutup/penuh, error 400/401/403/404/409/429/500, network/timeout/malformed, GET-only reconciliation, gagal tambahan mempertahankan enrollment awal, double submit menjadi satu POST, no automatic slot creation/retry/rollback, serta regression empat durasi/WITA/Visit dan preview seluruh interval. AX tree, Tab/focus trap, native select, fokus setelah mutation, serta geometry modal 320/375/390/430/768/1024/1440px diperiksa. Screenshot mobile diperiksa. TalkBack/NVDA/VoiceOver, touch/date picker/keyboard virtual perangkat nyata serta zoom manual masih perlu diuji; tidak mengklaim kepatuhan WCAG menyeluruh. Instrumen tidak sesuai dan fisik penuh diuji fixture karena master lokal hanya Piano dan tidak diubah untuk memaksa skenario.

Audit recurring untuk tahap 5C, tanpa implementasi:

- GET /api/schedules/recurring tersedia bagi ADMIN; POST /api/schedules/recurring-with-enrollment menerima satu studentId, optional instrumentId, teacherId, firstDate, untilDate, startTime, durationMinutes, locationType, studioId/visitAddress/visitNotes, capacity dan enrollmentType default REGULER.
- Tidak ada array studentIds atau pilihan banyak hari. Hari mingguan diturunkan dari firstDate; sesi berikutnya berjarak tujuh hari sampai untilDate secara inklusif. Periode maksimum 366 hari, secara implisit paling banyak 53 pertemuan; tidak ada field maxSessions. Jam berinterval 30 menit dan durasi mengikuti konfigurasi runtime. Tanggal menggunakan +08:00.
- Service membuat template isActive false, kemudian memanggil createWithEnrollment secara berurutan, satu transaksi per pertemuan dan notifikasi; menautkan setiap slot, lalu mengaktifkan template. Jika gagal, service mencoba deleteMany slot yang tercatat dan menghapus template. Ini cleanup kompensasi, bukan transaksi global; cleanup dapat gagal dan interaksi dengan pemrosesan notifikasi perlu dibahas sebelum integrasi. Lihat schedule.service.ts:288–363.
- Kapasitas dapat lebih dari satu, tetapi satu siswa awal saja per pertemuan. Enrollment tambahan lintas seluruh seri belum tersedia sebagai operasi atomik. Belum menentukan UI/rangkaian request untuk multi-siswa recurring pada tahap ini.

Pemindahan enrollment individual aman belum tersedia. enrollment.routes.ts hanya menyediakan GET detail, PATCH confirmation dan attendance; schedule replacement memindahkan seluruh enrollment aktif dan membatalkan sesi asal. Diperlukan endpoint transaksi resmi untuk memindahkan satu enrollment dengan validasi slot/instrumen/status/kapasitas/bentrok serta pembaruan notifikasi tanpa memengaruhi siswa lain. Tidak menggantinya dengan cancel+enroll atau PATCH slot.

File tahap ini: services/scheduleCreation.js dan scheduleEnrollments.js; components/admin/schedules/AddScheduleDialog.jsx, ScheduleCreationCapacity.jsx, DetailScheduleDialog.jsx, AddSessionStudent.jsx; pages/admin/LessonSchedules.jsx, scheduleCreation.css; tests/schedule-creation.test.mjs, schedule-enrollments.test.mjs; README.md. Tidak ada perubahan source/config backend, dependency, Login, data master, atau integrasi Dashboard/notifikasi. Seluruh perubahan tetap lokal di frontend/aulia-ui, tanpa commit/push/merge/deployment.

## Perapian form Tambah Jadwal setelah tahap 5B.1

Urutan form: Siswa; Instrumen Utama read-only dan Pengajar; Tanggal Les; Durasi Les; Jam Mulai dan Jam Selesai read-only; Studio/Lokasi (termasuk alamat/catatan Visit); Ketersediaan Studio; Jumlah Maksimal Siswa dalam Sesi; Batal/Simpan Jadwal. Pemilihan jenis sekali/berulang belum dibuat. Keterangan siswa disingkat menjadi “Siswa lainnya dapat ditambahkan melalui Detail Jadwal.” Penjelasan atomik/enrollment/API/server/POST/GET tidak ditampilkan sebagai copy form Admin; rincian teknis di bagian sebelumnya tetap berlaku. Jam Selesai tidak memiliki chevron dropdown. Retry katalog tetap tersedia melalui error terkait dan Muat Ulang Pilihan hanya muncul ketika diperlukan.

Jumlah Maksimal Siswa dalam Sesi menggunakan native select dengan komponen existing. Untuk Studio, select baru aktif setelah tanggal/jam/durasi/Studio valid dan seluruh bucket 30 menit berhasil dimuat. Ringkasan memakai kapasitas resmi katalog Studio, pemakaian tertinggi dan sisa terendah sepanjang seluruh interval. Rincian tanggal/jam WITA berada dalam details/summary native yang dapat diperluas. Jika kapasitas katalog berbeda dari response preview, Studio tidak ditemukan di salah satu bucket, atau satu request gagal, preview dianggap belum valid; tidak ada kapasitas rekaan dan penyimpanan tidak diizinkan. Error menyediakan Coba Lagi. Retry melewati cache kapasitas terkait melalui opsi fresh, mempertahankan deduplikasi/concurrency reader dan tidak menghapus cache detail/daftar.

Kebijakan frontend sementara yang perlu dikonfirmasi tim: untuk pembuatan sesi Studio baru, kapasitas kelas yang dapat dipilih dibatasi sampai sisa kapasitas fisik minimum sepanjang sesi, walaupun backend hanya membatasi class capacity <= Studio.maxCapacity dan menghitung penggunaan fisik dari enrollment aktif. Ini pembatasan konservatif tambahan pada form create, bukan perubahan payload/kontrak backend atau reservasi fisik. Contoh Studio kapasitas 6 dengan penggunaan 2 dan 4 pada dua interval: Terisi ditampilkan 4, Tempat Tersedia 2, pilihan jumlah siswa 1–2. Menetapkan kapasitas kelas 2 tidak memesan dua tempat; transaksi awal tetap mendaftarkan satu siswa. Backend tetap memvalidasi ulang saat mutation karena kondisi dapat berubah.

Pilihan kapasitas terikat pada snapshot preview yang sesuai dengan tanggal, waktu, durasi dan Studio. Perubahan konteks mengosongkan pilihan; hasil loading/error tidak memakai preview lama. Snapshot baru tidak menghidupkan kembali pilihan yang sudah tidak valid. Jika sisa minimum nol, pesan Studio penuh tampil, select dan simpan terkunci, termasuk perlindungan pada submit melalui Enter/requestSubmit. Tidak mengubah aksi Tambah Siswa ke Sesi ataupun aturan enrollment tambahan dari tahap 5B.1.

Visit tidak mengambil kapasitas fisik Studio dan tetap mengikuti validator positif-integer/rentang penyimpanan backend yang sudah dipakai. Dropdown menyediakan preset 1–50 serta Jumlah lainnya untuk nilai di atas preset, dengan input integer berlabel. Preset 50 bukan batas bisnis baru. Mekanisme yang sama menjaga dropdown tetap ringan jika Studio mempunyai batas sangat besar; input lainnya tetap tidak boleh melebihi batas efektif Studio atau batas Int penyimpanan yang sudah berlaku.

Alur POST, payload, service penyimpanan create/enrollment, timeout tanpa retry otomatis, pemeriksaan hasil tidak pasti, ref pengunci double submission dan invalidasi cache setelah berhasil tetap dipertahankan. Perubahan service hanya opsi fresh pada pembaca kapasitas GET untuk retry preview; service mutation tidak diedit. Tidak membuat/mengubah/menghapus record database pada perapian ini. Tidak menjalankan mutation recurring, edit, atau notifikasi.

File perapian: components/admin/schedules/AddScheduleDialog.jsx, ScheduleCreationCapacity.jsx, ScheduleFormField.jsx; pages/admin/scheduleCreation.css; services/scheduleReader.js; hooks/useCreationCapacity.js (baru); utils/creationCapacity.js (baru); tests/schedule-form-capacity.test.mjs (baru); README.md.

Pengujian fixture di Edge headless memeriksa urutan DOM/label, input read-only tanpa chevron, ringkasan min/max seluruh durasi, batas dropdown yang turun setelah durasi berubah, reset pilihan setelah tanggal/jam/Studio berubah, semua bucket 30 menit, response lama/cancellation, Studio penuh, error/missing Studio/kapasitas tidak cocok, fresh retry, serta tidak ada fallback. Visit diuji tanpa GET fisik, nilai di atas preset, dan penolakan desimal. Pemeriksaan accessibility tree/native select/details, Tab/focus trap dan fokus kembali, copy tanpa istilah teknis, serta geometry pada 320/375/390/430/768/1024/1440px dilakukan. Regression fixture Tambah/Detail/sesi bersama menguji lagi empat durasi, tengah malam WITA, submit ganda, timeout/rekonsiliasi GET, kegagalan sebagian, roster, kelas penuh dan 401. Screenshot mobile diperiksa. TalkBack/NVDA/VoiceOver, date picker/touch/keyboard virtual perangkat nyata dan zoom manual tetap belum diuji langsung.

Regression lokal nyata dilakukan read-only selain autentikasi: preview Studio Utama pada 15 Des 2026 pukul 08:00–09:00 menunjukkan 6 kapasitas/3 terisi/3 tersedia dan dropdown 1–3; Visit tidak memicu GET kapasitas fisik; Detail sesi bersama dua siswa dan aksi tambah yang terkunci karena kelas penuh tetap berfungsi; daftar Studio/Pengajar/Siswa dan logout berhasil. Geometry live diperiksa pada 320/768/1440px. Seluruh data uji terdahulu tetap dipertahankan. Backend wajib tetap bersih pada fae8dfd dan seluruh perubahan hanya lokal di frontend/aulia-ui, tanpa commit/push/merge/deployment.

## Tahap 5C — Jadwal berulang mingguan

Modal terbaru mempertahankan alur satu kali, dengan Jenis Jadwal default single. Recurring menggunakan firstDate, untilDate inklusif, startTime, durationMinutes, studentId, instrumentId utama eksplisit, teacherId, locationType, studioId atau visitAddress/visitNotes, capacity dan enrollmentType REGULER pada POST /api/schedules/recurring-with-enrollment. Tidak mengirim startsAt/endsAt atau array siswa. Response aktual: template, generatedSessions, sessionIds. ID seri disimpan terpisah dari scheduleId/enrollmentId; indikator Berulang berasal dari recurringScheduleId API.

Tanggal dibuat setiap tujuh hari dalam WITA, maksimal 366 hari/53 pertemuan. Hari mengikuti tanggal mulai. Semua bucket seluruh seri diperiksa melalui reader concurrency tiga, maksimum 212 GET (53 × durasi 120/30); cache dan pembatalan tetap berlaku. UI menampilkan jumlah pemeriksaan sebelum memilih kapasitas. Batas dropdown tetap minimum seluruh seri, tanpa data rekaan atau pelonggaran kebijakan konservatif. Visit tidak memeriksa fisik Studio. Durasi runtime diketahui 30/60/90/120; jam operasional resmi belum disepakati. Source backend belum melarang waktu lampau secara eksplisit; tidak menetapkan jam operasional atau kebijakan masa lalu baru di frontend.

Satu siswa awal saja per seri. Siswa tambahan menggunakan Detail tiap pertemuan; tidak ada mutation massal seluruh seri. Backend memakai transaksi per pertemuan, lalu cleanup kompensasi jika gagal, bukan atomik seluruh seri. Kegagalan setelah POST, termasuk respons error yang mungkin melibatkan cleanup, mengunci retry. GET recurring dan schedules hanya membantu pemeriksaan; kecocokan atribut tidak dianggap bukti identitas operasi dan tidak membuka POST ulang. Tanpa idempotency key atau endpoint status operasi, rekonsiliasi yang meyakinkan memerlukan pemeriksaan tim. Tidak menghapus data sebagai rollback frontend.

Pengujian nyata lokal: satu seri 84ca6824-50db-4cfb-b842-cbb00d165a43, Pengajar Demo, TEST Siswa Integrasi Tahap 4 Wali Existing, Piano, Studio Utama, kapasitas dua; tanggal 5 dan 12 Januari 2027, 14:00–15:00 WITA. Sesi c1dc2743-e61b-4d10-bd51-f07fffe614de / enrollment eeb74879-23a1-4d68-a8ba-8646b88a6cd3; sesi 4bc5eb0e-7dc3-4562-aa64-45400f76a8e3 / enrollment f898f92d-4fed-44bf-a6ca-366d9fdfd00a. Kedua pertemuan terverifikasi melalui GET. Antrean baru 24 TERJADWAL, sentAt null; tidak diproses. Detail Berulang berhasil dibuka setelah refresh/login ulang. Geometry 320/768/1440 diperiksa. Skrip awal berhenti pada selector pengujian setelah sukses simpan; verifikasi lanjutan dilakukan read-only, tanpa membuat seri kedua.

Fixture tanggal menguji batas inklusif, tanggal tidak valid/akhir sebelum mulai, 366 hari/53 sesi, pergantian tahun, serta zona perangkat UTC/Jakarta/Los Angeles. Suite existing digunakan untuk regression. Belum dilakukan fixture menyeluruh khusus recurring untuk cleanup tidak lengkap, kegagalan sebagian, timeout, full pada pertemuan akhir, dan race periode; jangan menganggap skenario tersebut sudah terverifikasi. Belum diuji TalkBack/perangkat nyata, zoom manual atau seluruh viewport recurring 375/390/430/1024. Backend preview batch, idempotency/status operasi, enrollment seluruh seri, dan pemindahan individual tetap kebutuhan tim. Edit/cancel/move/Dashboard/notifikasi belum diintegrasikan.

File tahap 5C: services/recurringSchedules.js (baru), tests/recurring-schedules.test.mjs (baru), AddScheduleDialog.jsx, useCreationCapacity.js, creationCapacity.js, services/schedules.js, LessonSchedules.jsx, LessonScheduleTable.jsx, DetailScheduleDialog.jsx dan README.md. Backend read-only, tanpa commit/push/merge/deployment.

## Perapian tanggal dan penyelesaian fixture recurring tahap 5C

Tanggal Mulai dan Tanggal Akhir kini memakai ScheduleDateField.jsx yang sama (Input type=date native, Calendar kiri, label/error terhubung), wrapper dan kelas styling existing. Desktop dua kolom dan mobile satu kolom mengikuti schedule-form-columns existing. Tinggi, padding, font, radius dan ikon diperiksa melalui computed styles browser. Card periode sesudah tanggal menampilkan hari otomatis, jumlah pertemuan dan rentang tanggal. Ringkasan akhir tidak mengulang hari/jumlah/periode; daftar seluruh pertemuan tetap tertutup default. Tidak mengubah payload, kontrak, service mutation atau aturan bisnis.

Fixture browser baru: tests/browser/recurring-ui.mjs dan helper cdp.mjs. Jalankan frontend lokal pada 5173 serta browser Chromium/Edge headless terisolasi dengan remote-debugging-port=9234, lalu node tests/browser/recurring-ui.mjs dari folder frontend. Semua request Axios diganti adapter mock selama pengujian; tidak mengirim mutation ke database nyata. Screenshot fixture disimpan ke direktori TEMP: sunar-recurring-dates-320.png dan sunar-recurring-dates-1440.png. Browser harus terisolasi agar tidak mengganggu sesi kerja pengguna.

Pengujian tambahan lulus: pembuatan seri gagal sebagian; orphan/sisa sesi setelah cleanup backend tidak lengkap (simulasi response, bukan menjalankan cleanup backend); timeout/hasil tak pasti; dua seri identik ambigu; GET rekonsiliasi tetap mengunci submit; submit ganda hanya satu POST; tidak ada PATCH/DELETE/rollback otomatis. Preview diuji penuh di tanggal terakhir, gagal satu tanggal dan retry, race perubahan akhir periode serta penggantian recurring ke single selama request tertunda, pembatalan consumer/respons lama, serta batas concurrency tiga. Validasi tanggal akhir sebelum awal, batas 366 hari dan tanggal valid diuji bersama suite tanggal existing. Native date, styles kedua input, label/accessibility tree, Tab/focus trap, field kondisional tidak ada di DOM saat single, dan reflow 320/375/390/430/768/1024/1440 diperiksa pada Edge headless. Screenshot aktual diperiksa. Tidak membuat seri uji tambahan.

Keterbatasan: fixture frontend tidak membuktikan transaksi/cleanup backend, perilaku jaringan production, atau keamanan rekonsiliasi backend secara menyeluruh. TalkBack/NVDA/VoiceOver, keyboard virtual/touch perangkat nyata dan interaksi popup date picker lintas browser tetap perlu diuji manual. Idempotency key/status operasi dan rekonsiliasi authoritative tetap kebutuhan backend; retry recurring sengaja tetap terkunci ketika hasil tidak pasti. Catatan bagian tahap 5C sebelumnya tentang skenario fixture yang belum selesai digantikan oleh hasil tambahan ini, bukan klaim backend terverifikasi penuh.

File perubahan tahap perapian: AddScheduleDialog.jsx; ScheduleDateField.jsx (baru); tests/browser/cdp.mjs dan recurring-ui.mjs (baru); README.md. Tidak ada perubahan backend, data existing, service penyimpanan, atau seri uji tambahan.

## Custom date picker dan dropdown Sunar Sanggita

Audit awal menemukan hanya Radix Dialog tersedia, tanpa Calendar/Popover/Select. Ditambahkan @radix-ui/react-popover ^1.3.4 dan @radix-ui/react-select ^2.4.4; Dialog diselaraskan dari 1.3.1 menjadi ^1.3.4 agar react-focus-scope 1.3.4 serta dismissable-layer 1.2.4 terdeduplikasi. Tidak menambahkan date-fns, react-day-picker, cmdk, atau library kalender kedua. Kalender lokal menggunakan helper tanggal WITA existing.

Komponen baru: ui/date-picker.jsx (CalendarPanel dalam Radix Popover), ui/select-control.jsx (Radix Select serta searchable combobox dalam Popover), ui/controls.css. Tanggal ditampilkan DD/MM/YYYY, value tetap YYYY-MM-DD. Pemilihan tahun/bulan, prev/next, roving fokus tanggal dengan panah, Home/End dan PageUp/PageDown, min/max disabled, Escape dan fokus kembali tersedia. Kalender berbahasa Indonesia, pilihan primary #5666F1; tidak mengandalkan timezone perangkat untuk identitas tanggal. Root Popover memakai portal body/collision handling dan scroll internal bila tinggi terbatas. Pengujian mengungkap konflik focus-scope sebelum dependency disejajarkan; tidak menyelesaikannya dengan mematikan trap modal.

Select mempertahankan interface value/onChange event target value/name agar handlers existing tidak berubah. Siswa/Pengajar/Wali memakai pencarian, listbox/selected/disabled, input berlabel, Arrow keys/Enter dan Escape. Opsi panjang membungkus, list dapat discroll, dan opsi kosong tetap memetakan string kosong tanpa mengubah ID/payload. Radix dapat menyediakan native select tersembunyi untuk mekanisme form, tetapi tampilan/interaksi pengguna custom. MultiSelect instrumen/studio Pengajar yang sebelumnya custom dan memakai checkbox tetap digunakan kembali.

Penggunaan diperbarui melalui ScheduleFormField untuk form Jadwal dan Data Siswa, ScheduleDateField untuk tanggal, AddSessionStudent, ScheduleFilters, tanggal acuan LessonSchedules, filter Konfirmasi/Pengingat dan pilihan slot DashboardSummaryCards. Form Studio tidak mempunyai native dropdown/tanggal sehingga field master numerik/teksnya dipertahankan. Tidak mengintegrasikan Dashboard/notifikasi atau mengubah data simulasi. Tidak mengubah service payload, backend atau database.

vite.config.js menambahkan prebundle ketiga primitive dan dedupe focus-scope/dismissable-layer. Cache createServer suite SSR dipindahkan ke node_modules/.vite-tests supaya suite tidak mengganggu cache server Vite yang sedang berjalan. Tidak membuat server development duplikat. package.json/package-lock.json diperbarui sesuai dependency tersebut.

Fixture browser tersimpan: tests/browser/custom-controls.mjs dan recurring-ui.mjs (helper cdp.mjs existing). Membutuhkan frontend 5173 serta browser Chromium/Edge terisolasi pada remote-debugging-port 9234. API dimock; tidak menyimpan ke database. Uji mencakup pencarian Siswa/Pengajar, Enter/panah/PageDown/Escape/fokus kembali, nested dropdown bulan/tahun dalam kalender dalam modal, selected/min disabled, display/internal date dalam timezone America/Los_Angeles, AX tree, serta popup bounds/reflow pada tujuh viewport CSS 320/375/390/430/768/1024/1440. Screenshot tersimpan di TEMP sunar-custom-calendar-320.png, sunar-custom-calendar-1440.png dan sunar-custom-combobox.png. Fixture master membuka form Siswa dengan pilihan instrumen custom, multiselect Pengajar existing dan form Studio, lalu membatalkan tanpa mutation. Fixture recurring menguji kembali preview seluruh seri/interval, periode berubah, jenis berubah, partial preview, kelas penuh, submit ganda, timeout dan rekonsiliasi tanpa retry. Semua lulus setelah penyelarasan Radix/cache. Suite service existing juga dipertahankan.

Keterbatasan: tujuh ukuran adalah viewport CSS headless, bukan pengujian touch/keyboard virtual perangkat Android/iOS. TalkBack/NVDA/VoiceOver, gesture touch, zoom manual, serta lintas browser Safari/Firefox masih memerlukan pengujian manual. Fixture frontend tidak membuktikan cleanup transaksi backend. Build tetap memiliki warning bundle >500 kB. npm audit --omit=dev melaporkan nol vulnerability produksi pada saat pemeriksaan; audit seluruh dependency awal melaporkan satu low pada toolchain development, tanpa audit fix otomatis.

Semua perubahan lokal hanya frontend, frontend/aulia-ui HEAD ca56d6f. Tidak ada commit/push/merge/deployment, perubahan backend fae8dfd atau data existing.

## Tahap 6A — Dashboard Admin memakai API lokal (backend fae8dfd)

Bagian ini menggantikan sumber simulasi Dashboard Admin yang dijelaskan pada riwayat sebelumnya. AdminDataProvider dan dummy data tetap dipertahankan untuk halaman Dashboard Pengajar, Konfirmasi, dan Pengingat yang belum diintegrasikan. Tidak mengintegrasikan Tahap 5D/5E atau AI.

- Jadwal Hari Ini menghitung UUID sesi konkret yang dimulai dalam hari WITA, kecuali DIBATALKAN. DITUTUP dan SELESAI tetap termasuk sesuai definisi, bukan interpretasi kehadiran.
- Jadwal Mendatang mengambil seluruh sesi setelah akhir hari ini melalui GET /schedules dengan from awal besok tanpa to. Tidak dibatasi tujuh hari; recurring tidak dikembangkan ulang di frontend. Tautan existing menuju halaman Jadwal masih membuka periode awal; cakupan ini disebutkan pada card.
- Total Murid Hari Ini adalah studentId unik dari enrollment bukan DIBATALKAN pada sesi bukan DIBATALKAN. Tidak memakai jumlah Data Siswa, jumlah enrollment, atau attendanceStatus. Jika detail gagal/berubah atau terdapat lebih dari 60 slot aktif hari ini, angka pasti ditampilkan belum tersedia; tidak menjumlahkan hasil parsial. Daftar menyebut jumlah gagal/terbatas, dan retry GET mempertahankan batas keselamatan tersebut.
- Jadwal Hari Ini/Besok/tanggal kalender menampilkan paling banyak empat baris, satu per enrollment aktif, dengan slot kosong tetap dinyatakan tanpa siswa rekaan. Batas empat tidak membatasi statistik. Instrumen berasal dari katalog API dan relasi aktual pada jadwal; filter UUID dipertahankan saat tanggal berubah.
- Kalender memuat metadata bulan terlihat saja, tanpa fanout detail siswa sebulan penuh. Semua batas hari/bulan dan format tanggal menggunakan Asia/Makassar/+08:00.
- Kapasitas membaca GET /capacity/studios untuk seluruh studio aktif pada satu interval 30 menit hari ini. Default adalah waktu WITA saat halaman dibuka, dibulatkan ke bawah. Kapasitas fisik, used, remaining, dan isFull berasal dari API; tidak memakai capacity kelas. Visit tidak dihitung oleh endpoint. Interval tengah malam diberi tanggal akhir yang jelas; tautan memakai UUID studio. Tidak mengklaim seluruh hari sudah diperiksa.
- Notifikasi memakai tiga GET terpisah: KONFIRMASI, PERUBAHAN_JADWAL, dan PENGINGAT; from/to memfilter scheduledAt hari ini WITA. Adapter mempertahankan meta.summary untuk TERJADWAL, DIPROSES, TERKIRIM, GAGAL; bukan panjang data yang dibatasi 100. Status pengiriman tidak dianggap jawaban konfirmasi/kehadiran. Ringkasan konfirmasi dan perubahan ditampilkan terpisah dalam Hal Urgent; pengingat dalam card Riwayat Pengingat.
- Riwayat menampilkan paling banyak tiga record dari daftar yang disediakan backend, bukan tiga aktivitas terbaru global. Backend mengurutkan scheduledAt ASC, membatasi 100 dan belum mempunyai pagination/sort terbaru. Keterangan cakupan dan kelengkapan ditampilkan. Tidak mengambil nomor telepon/message body/token ke DTO Dashboard; ketika nama pengajar tidak tersedia pada relasi user, label penerima menyebut perannya dan siswa terkait tanpa mengarang nama.
- Hal Urgent hanya menyimpulkan kondisi yang berhasil diperiksa. Kegagalan salah satu sumber tidak diartikan nol atau semua aman. Penuh/melebihi kapasitas dan pengiriman gagal diprioritaskan sebelum mendekati penuh. Tidak memanggil process, process-mock, retry, atau WhatsApp.
- createDashboardReader memakai cache/queue createScheduleReader: concurrency tiga, TTL 60 detik, maksimal 128 entri, deduplikasi GET, pembatalan per consumer, serta fresh GET saat retry. Metadata dan detail hari ini dibagi antarwidget. Cold load default sekitar 8 + min(N, 60) GET: metadata hari ini/bulan/mendatang, katalog, tiga notifikasi, kapasitas, dan N detail slot aktif. Request terbatasi per detail, bukan batas total sesi mendatang; query mendatang belum mempunyai count/pagination server. Pindah bulan hanya satu metadata GET, pindah tanggal memuat detail tanggal terkait, pindah interval satu GET kapasitas. Tidak melakukan polling API.
- State loading/error/empty dan retry independen per widget. Key tanggal/bulan/interval mencegah respons lama ditampilkan pada pilihan baru. Kegagalan statistik menggunakan tanda belum tersedia; nol hanya untuk respons sukses yang memang kosong. Skeleton tabel, focus indicator, label tombol, ARIA status, serta breakpoint existing dipertahankan. DIPROSES menggunakan badge teks Diproses.

Pengujian otomatis baru: node tests/dashboard-api.test.mjs. Fixture browser: node tests/browser/dashboard-ui.mjs, menggunakan browser Chromium/Edge terisolasi port 9234 dan frontend Vite port 5173. Fixture mengganti adapter Axios, memblokir mutation selain login mock, dan memakai base URL .invalid selama pengujian. Tidak menyalin environment rahasia dan tidak mengubah data existing. Screenshot pengujian ada di TEMP/sunar-dashboard-api-320.png dan TEMP/sunar-dashboard-api-1440.png, bukan repository.

Pengujian mencakup sesi bersama, siswa sama pada beberapa sesi, pembatalan, slot kosong, Visit, future recurring tanpa ekspansi, seluruh detail vs batas 60, summary lebih dari 100 record, empat status pengiriman, cache/TTL/cancellation, error HTTP/network/format, retry, tanggal WITA pada tiga zona perangkat, pergantian bulan/tahun, respons lama setelah perubahan tanggal/bulan, filter instrumen, keyboard/fokus, accessibility tree, serta reflow tujuh viewport 320–1440px. Sembilan suite sebelumnya dan fixture custom-controls/recurring digunakan untuk regression.

GET berautentikasi lokal melalui adapter baru berhasil: hari audit 9 Desember 2026 WITA memiliki 0 sesi hari ini, 8 sesi mendatang, 7 slot bulan terlihat, 2 studio aktif, dan 1 instrumen. Kredensial/token hanya dalam memori proses pengujian, tidak dicatat di sini. Tidak membuat data baru untuk mengisi tampilan.

Keterbatasan tetap: belum ada endpoint agregasi siswa unik/count sesi mendatang, pagination notifikasi, atau preview kapasitas harian batch. Lebih dari 60 detail tidak menghasilkan total siswa pasti; retry bukan pengambilan otomatis tanpa batas. Relasi pada notifikasi adalah data join terkini, bukan jaminan snapshot immutable. TalkBack/NVDA/VoiceOver dan touch/keyboard virtual perangkat nyata belum diuji; fixture frontend tidak memverifikasi transaksi/cleanup backend. Perubahan lokal pengguna pada teks LessonSchedules.jsx dipertahankan, terpisah dari implementasi 6A.

## Perapian UI/UX Writing Dashboard dan Jadwal Les

Bagian ini menggantikan copy panjang pada antarmuka 6A tanpa mengubah definisi statistik, endpoint, payload, cache, batas detail, atau mekanisme penyimpanan. Perubahan lokal pengguna yang sebelumnya mempersingkat penjelasan statistik Jadwal dipertahankan maksudnya: kini hanya rentang tanggal dan WITA ditampilkan.

- Card statistik Dashboard kembali hanya menampilkan ikon, nilai, judul, dan tautan ketika data berhasil dimuat. Loading/error/jumlah murid belum lengkap tetap terlihat jika relevan. "Hal Urgent" menjadi "Perlu Perhatian".
- Daftar Dashboard tidak lagi menjelaskan jumlah baris berhasil dimuat. Empty state membedakan hari ini, besok, tanggal lain, dan filter tanpa hasil; kegagalan dan kelengkapan tetap dijelaskan terpisah.
- Label halaman Jadwal menjadi "Pilih Tanggal" dan "Muat Ulang". Format periode, misalnya 7–13 Desember 2026 (WITA), adalah presentasi saja: batas query from/to tidak berubah. Statistik halaman Jadwal tetap dihitung dari slot pada periode dan filter Pengajar/Studio sesuai implementasi existing, bukan jumlah siswa/enrollment; penjelasan teknis tidak lagi memenuhi halaman pengguna.
- Petunjuk penambahan siswa berada pada form/Detail, bukan paragraf di atas tabel. Keterangan Edit belum tersedia berada pada dialog Edit. Toast menyebut hasil simpan tanpa mengklaim pesan telah terkirim.
- Kapasitas tetap memakai nilai terisi tertinggi dan sisa terendah pada seluruh interval dan tanggal terkait. Penjelasan serta interval rinci ditempatkan pada disclosure "Lihat rincian kapasitas", tertutup secara default. Copy utama tetap menjelaskan pemeriksaan seluruh tanggal recurring, perubahan ketersediaan, dan bahwa kapasitas sesi bukan reservasi kapasitas fisik.
- Hasil penyimpanan tidak pasti tetap mengunci submit sesuai mekanisme sebelumnya. Kalimat UI mengingatkan pengguna memeriksa daftar sebelum mencoba lagi; recurring tetap tidak membuka retry ketika hasil belum pasti. Tidak ada perubahan transaksi atau fallback dummy.
- Helper scheduleFormMessage hanya menerjemahkan teks untuk tampilan. Nilai error, flags uncertain, validasi, dan respons service tetap sama. Nama field/internal identifiers tidak diubah. Informasi teknis API/UUID/enrollment/response tetap dalam dokumentasi developer.
- Riwayat Dashboard tetap berdasarkan scheduledAt hari ini dan meta.summary, bukan tiga aktivitas terbaru global. Keterangan batas 100 pengingat paling awal berada pada bantuan yang dapat dibuka, bukan paragraf panjang utama. Halaman Konfirmasi/Pengingat terpisah tetap belum diintegrasikan.
- Test tambahan: node tests/ux-writing.test.mjs. Fixture browser Dashboard kini juga menguji compact card, format periode, kontrol Tambah satu kali/recurring, bantuan kapasitas, copy Detail/Tambah Siswa, pemberitahuan Edit, keyboard/fokus dan tujuh viewport. Fixture recurring tetap memverifikasi submit terkunci dan tidak ada retry otomatis setelah hasil simpan tidak pasti.

### Tahap 6B — Dashboard Pengajar berbasis API

- Identitas tetap menggunakan profil terverifikasi GET /auth/me. Dashboard tidak membaca AdminDataProvider, data master simulasi, token Admin, atau endpoint notifikasi.
- services/teacherDashboard.js menggunakan GET /schedules dan GET /schedules/:id. Backend memaksakan teacherId dari JWT; frontend juga menolak response dengan Teacher UUID yang berbeda. DTO jadwal existing hanya diproyeksikan ke tampilan, tanpa menyimpan kontak siswa/wali.
- Jumlah sesi adalah UUID ScheduleSlot unik yang tidak dibatalkan. Card mengelompokkan siswa aktif dalam satu sesi; enrollment dibatalkan tidak ditampilkan. Slot kosong tetap ditampilkan tanpa siswa buatan. Recurring menggunakan pertemuan konkret dari backend.
- Hari ini memakai startsAt dalam batas hari Asia/Makassar. Mendatang dimulai esok hari WITA, tanpa batas tujuh hari. Tidak ada regenerasi seri. Header dan request hari ini diperbarui setelah pergantian tanggal, termasuk ketika tab kembali aktif.
- GET daftar belum memuat siswa. Reader per identitas memakai cache TTL 60 detik, batas 128 entry, deduplikasi dan concurrency tiga dari scheduleReader. Maksimal 60 detail hari ini dan 8 detail mendatang dimuat otomatis; tombol tampilkan lebih banyak melanjutkan secara eksplisit. Cold read normal = 2 request daftar + detail hari ini (maks. 60) + detail mendatang (maks. 8). Daftar mendatang belum memiliki pagination server.
- Data parsial/terbatas dibedakan dari kosong dan gagal. Total sesi berasal dari metadata lengkap, sedangkan pembacaan ringkasan dikunci sampai seluruh detail hari ini lengkap. Retry GET memakai fresh; tidak ada retry mutation, polling jaringan, penyimpanan token tambahan atau fallback dummy. Pending GET dibatalkan dan cache dibersihkan saat halaman/sesi ditinggalkan.
- Web Speech API id-ID tetap hanya berjalan setelah tombol ditekan, tersedia tombol hentikan, dan dibatalkan saat teks berubah/logout/unmount. Ringkasan mencakup semua siswa dalam sesi yang sama, lokasi Visit dan catatan. Speech bukan pengganti screen reader; suara Indonesia bergantung perangkat.
- tests/teacher-dashboard-api.test.mjs dan tests/browser/teacher-dashboard-ui.mjs menggunakan fixture untuk kegagalan, data parsial, sesi bersama, WITA, cancellation, keyboard, AX tree dan speech stub. Validasi suara perangkat serta TalkBack/NVDA/VoiceOver tetap perlu pengujian manual. Emulasi page-scale dan ukuran teks 200% bukan klaim seluruh perilaku zoom browser nyata telah terverifikasi.
- Notifikasi Pengajar ditunda karena GET /notifications hanya mengizinkan ADMIN. GenAI, kehadiran, perubahan sesi dan pemindahan siswa tidak termasuk tahap ini.

Verifikasi lokal Tahap 6B:
- Login Pengajar nyata, GET profil/daftar/detail sendiri dan pembatasan query berhasil. GET detail serta history milik Pengajar lain, notifikasi, dan master privat ditolak 403. UI nyata menampilkan profil dan tiga sesi mendatang, lalu logout memfokuskan judul Login.
- Seluruh 12 suite Node, lint, build dan fixture browser Pengajar lulus. Custom controls dan recurring lulus. Fixture Dashboard Admin semula sensitif terhadap interval default 23:30 yang telah di-cache; pengulangan salinan harness TEMP dengan remount sebelum uji kapasitas penuh lulus, tanpa perubahan test atau modul Admin.
- Keyboard native button pada harness CDP memerlukan event teks Enter/Space; harness Pengajar menyediakannya. Screenshot fixture 320 dan 1440 px diperiksa; tujuh viewport, AX tree, pembesaran halaman/teks 200% teremulasi dan focus restoration diuji. Audio perangkat, zoom native browser serta TalkBack tetap perlu verifikasi manual.