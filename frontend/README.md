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
  services/api.js     # Axios client untuk integrasi REST API mendatang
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

Simpan dummy data di src/data/ dan gunakan useState di komponen atau custom
hook. Jangan panggil backend pada tahap UI ini. Setelah kontrak endpoint
tersedia, buat service per domain di src/services/ yang menggunakan client
api; komponen tidak perlu menyimpan detail HTTP.

Salin .env.example menjadi .env.local dan isi VITE_API_BASE_URL saat
integrasi dimulai. Belum ada endpoint, autentikasi, interceptor, atau request
otomatis. Variabel VITE_* tersedia di browser; jangan isi dengan rahasia.

## Aksesibilitas saat implementasi desain

- Gunakan landmark header, nav, main, dan heading berurutan.
- Gunakan button untuk aksi dan link untuk navigasi dengan nama yang jelas.
- Hubungkan label ke input dan deskripsi error; jangan mengandalkan warna saja.
- Pertahankan fokus terlihat, urutan Tab alami, dan akses seluruh aksi via keyboard.
- Saat navigasi dibuat, tambahkan skip link dan kelola fokus setelah navigasi.
- Uji keyboard dan screen reader terutama alur pengajar; primitive UI saja belum menjamin aksesibilitas.

Referensi konfigurasi: https://ui.shadcn.com/docs/components-json

## Halaman login

Login berada di `/login`; path awal diarahkan ke sana. Komposisi memakai aset
asli `src/assets/images/logo-sunar-sanggita.jpg` dan `login-background.png`.
CSS login ada di `src/pages/login.css`: layout desktop dua kolom, layout mobile
vertikal, glass panel, serta gradient border input 1.5px mengikuti radius 20px.
Font memakai Arial karena file/font specification Figma belum tersedia.
Teks abu-abu dipergelap dan tombol mendapat overlay gelap tipis untuk kontras.

File implementasi:
- `src/pages/Login.jsx`: state form, show/hide password, error, dan Signup placeholder.
- `src/components/common/LoginField.jsx`: label, input, dan hubungan pesan error.
- `src/components/ui/{input,button}.jsx`: primitive JSX lokal dengan pola komposisi shadcn.
- `src/data/accounts.js`: akun dummy publik untuk pengujian frontend.
- `src/services/auth.js`: autentikasi dummy async dan penyimpanan username saja.
- `src/utils/validateLogin.js`: validasi kolom wajib.
- `src/routes/AppRoutes.jsx`: routing login dan pemeriksaan role berbasis state.
- `src/pages/DashboardPlaceholder.jsx`: placeholder kedua role dan fokus heading setelah navigasi.
- `src/App.jsx`: BrowserRouter dan state pengguna; template Vite dihapus.

| Role | Username | Password | Tujuan |
| --- | --- | --- | --- |
| Admin | admin | Admin123! | /admin/dashboard |
| Pengajar | pengajar | Pengajar123! | /pengajar/dashboard |

Remember me hanya mengingat username di localStorage setelah login berhasil.
Password tidak disimpan. Sesi menggunakan useState sehingga refresh kembali ke
login. Guard route ini hanya simulasi frontend; otorisasi sesungguhnya nanti
harus dilakukan backend. Ganti fungsi login di service saat integrasi Axios.
Signup menampilkan pesan bahwa registrasi belum diimplementasikan.

Pengujian manual: submit kosong, kredensial salah, login kedua role, toggle
password via keyboard, checkbox via Space, reload dengan Remember me, serta
viewport mobile dan zoom. Pastikan screen reader membaca label dan error.
Lint/build serta pemeriksaan fungsi auth dan validasi dijalankan; pengujian
visual di browser dan screen reader belum dilakukan di lingkungan pengerjaan.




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

### Revisi Login dua role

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
