# Kamus Data

Semua file di `data/clean/` dan `data/intent/` sudah dianonimkan: tidak ada nama siswa, nomor HP, alamat, maupun catatan bebas. Nama pengajar (staf) tetap ditampilkan.

- `student_id` dan `family_id` adalah hash SHA-256 ber-salt (10 karakter heksadesimal pertama).
- `student_id` = hash(salt, nomor HP, nama yang dibersihkan). `family_id` = hash(salt, nomor HP). Siswa yang memakai nomor orang tua yang sama mendapat `family_id` yang sama.
- ID hanya konsisten bila salt (`DS_SALT`) sama. Salt **tidak** di-commit.

Cara membuat ulang: jalankan notebook `01_wrangling.ipynb` (untuk `data/clean/`) dan `python scripts/make_intent_dataset.py` (untuk `data/intent/`).

## `data/clean/jadwal.csv`: satu baris = satu sesi mingguan

Sumber: 7 sheet per hari (Senin s.d. Minggu).

| Kolom | Tipe | Keterangan |
|---|---|---|
| `id_sesi` | teks | `HARI-baris` (mis. `SEN-005` = sheet Senin baris 5). Bisa ditelusuri ke sel sumber. |
| `hari` | teks | Senin … Minggu |
| `urutan_hari` | int | 0 = Senin … 6 = Minggu (untuk pengurutan) |
| `jam_mulai`, `jam_selesai` | teks `HH:MM` | Kosong bila sel waktu tidak terbaca |
| `mulai_menit`, `selesai_menit` | int | Menit sejak 00:00 (untuk perhitungan) |
| `durasi_menit` | int | `selesai - mulai` |
| `durasi_diasumsikan` | bool | True bila sel hanya berisi jam mulai tanpa durasi; durasi diisi 60 menit. Durasi dalam kurung, mis. "(1 Jam)", dipakai langsung |
| `waktu_ada_revisi` | bool | True bila sel waktu memuat catatan dalam kurung selain durasi, mis. "(majukan ke 15.00)" |
| `pengajar` | teks | Nama pengajar setelah normalisasi (spasi, huruf, alias `Yopie`→`Yopi`) |
| `instrumen` | teks | Keyboard, Piano, Drum, Gitar, Biola, Vokal, Rindik, atau `Tidak diketahui` |
| `jenis_lokasi` | teks | `STUDIO`, `VISIT`, `TIDAK_DIKETAHUI` |
| `cabang` | teks | Soka, Subita, Kerobokan, Tabanan, Jakarta, Surabaya, `Visit`, atau `Tidak diketahui` |
| `jenis_jadwal` | teks | `REGULER`, atau `PENGGANTI` (baris di bawah judul "Jadwal Pengganti Sementara") |
| `is_trial` | bool | Kolom nama memuat kata "trial" |
| `jumlah_peserta` | int | Siswa dalam satu sesi (>1 = kelas bersama) |
| `family_id` | teks | Hash nomor HP; kosong bila nomor tidak terbaca |
| `hp_tersedia` | bool | Nomor HP terbaca |
| `ada_catatan` | bool | Kolom Catatan terisi (isinya tidak disimpan) |

## `data/clean/peserta.csv`: relasi sesi ↔ siswa

| Kolom | Keterangan |
|---|---|
| `id_sesi` | FK ke `jadwal.id_sesi` |
| `student_id` | ID siswa. Satu sesi kelas bersama punya beberapa baris. |

## `data/clean/siswa.csv`: status siswa

Sumber: sheet Database Siswa. Potret status pada satu waktu, didominasi siswa keyboard.

| Kolom | Keterangan |
|---|---|
| `student_id`, `family_id` | ID (skema sama dengan `peserta.csv`, sehingga bisa di-join bila nama dan nomor ditulis sama) |
| `pengajar_utama` | Pengajar pertama yang tercatat |
| `instrumen_utama` | Instrumen pertama yang tercatat |
| `jumlah_instrumen` | Jumlah instrumen yang tercatat untuk siswa |
| `lokasi` | `Studio` atau `Rumah` (home visit) |
| `status` | `ACTIVE`, `OFF`, atau `TIDAK_DIKETAHUI` |
| `ukuran_keluarga` | Jumlah siswa dengan `family_id` sama |

## `data/clean/trial.csv`: follow-up trial

Sumber: sheet Follow Up Trial.

| Kolom | Keterangan |
|---|---|
| `student_id`, `family_id` | ID |
| `instrumen`, `pengajar`, `cabang` | Setelah normalisasi |
| `hasil_tercatat` | Dari kolom Catatan: `LANJUT`, `TIDAK_LANJUT`, `BELUM_KONFIRMASI`, `MASIH_TRIAL`, atau `KOSONG` |
| `terdaftar_reguler` | **Inferensi:** `student_id` muncul di sesi non-trial di `jadwal.csv` |

## `data/clean/pengajar.csv`

| Kolom | Keterangan |
|---|---|
| `pengajar` | Nama pengajar |
| `instrumen`, `cabang` | Dari sheet Data Pengajar (kosong bila pengajar hanya muncul di jadwal) |
| `ada_di_data_pengajar` | False = pengajar ada di jadwal tetapi tidak tercatat di sheet Data Pengajar |

## `data/intent/intent_dataset.csv`: data SINTETIS untuk tim Gen AI

Pesan orang tua buatan dari template (bukan pesan asli). Nama di dalam teks adalah nama generik, bukan nama siswa SSG.

| Kolom | Keterangan |
|---|---|
| `id` | `SYN-xxxx` |
| `teks` | Pesan, dengan variasi gaya chat (huruf kecil, tanpa tanda baca, singkatan) |
| `intent` | `daftar`, `jadwal_ulang`, `izin_batal`, `tanya_jadwal`, `lainnya` |
| `subtopik` | Kelompok konsep di dalam intent, mis. `pindah_jam`, `guru`, `biaya_les` (daftar lengkap di `scripts/make_intent_dataset.py`) |
| `template_id` | Template asal |
| `sumber` | Selalu `sintetis` |
| `split` | `train`/`test`. Dibagi **per template**: semua variasi satu template ada di sisi yang sama, sehingga model diuji pada pola kalimat yang belum pernah dilihat. Satu template per subtopik masuk `test` (sekitar 30% template), sehingga tiap subtopik ada di train dan test. |

**Keterbatasan:** variasi bahasa terbatas pada template; belum mencakup bahasa Bali, typo berat, atau pesan yang memuat dua maksud. Sebaiknya dilengkapi dengan pesan asli yang sudah dianonimkan bila PIC mengizinkan.

## `data/intent/catatan_admin_berlabel.csv`: catatan asli, label belum final

Catatan admin dari kolom Catatan di sheet per hari. Catatan dari baris home visit, serta catatan yang memuat alamat, angka panjang, atau nama siswa, dibuang.

| Kolom | Keterangan |
|---|---|
| `id` | `ADM-xxx` |
| `teks` | Catatan admin (bukan pesan orang tua; gaya bahasanya berbeda) |
| `intent` | Label dari aturan kata kunci |
| `label_oleh` | `aturan_kata_kunci` |
| `perlu_review` | True: label wajib dicek manual sebelum dipakai untuk melatih atau menguji model |
