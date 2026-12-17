# Data Science: Sunar Sanggita

## Masalah dan peran data

Sunar Sanggita mengelola jadwal les musik secara manual di Google Sheets dan grup WhatsApp, tanpa validasi. Akibatnya sering terjadi jadwal ganda (double booking) dan kelebihan kapasitas ruang. Bagian Data Science mengolah spreadsheet jadwal UMKM untuk:

- mengukur seberapa padat jadwal dan di mana risiko kelebihan kapasitas terjadi, sebagai acuan kuota ruang di aplikasi;
- menyediakan data bersih untuk tim backend (bahan import) dan dasbor;
- menyiapkan dataset pesan berlabel untuk model klasifikasi intent tim Gen AI.

## Pertanyaan bisnis

1. Pada jadwal mingguan periode November 2026, berapa persen interval 30 menit di cabang Soka yang jumlah sesinya melebihi jumlah ruang (2 ruang, dari sheet ketersediaan), pada hari dan jam apa, dan berapa puncak sesi bersamaan di cabang lain? Hasilnya untuk menetapkan batas kuota ruang di aplikasi.
2. Pada jadwal mingguan periode November 2026, berapa jam mengajar tiap pengajar, dan berapa persen dari total jam yang dipegang tiga pengajar terpadat? Hasilnya untuk pembagian jadwal siswa baru.
3. Berapa persen siswa di Database Siswa per November 2026 yang berstatus OFF, secara keseluruhan dan per alat musik? Hasilnya untuk menentukan data status siswa yang perlu dicatat aplikasi.
4. Dari seluruh siswa di daftar Follow Up Trial per November 2026, berapa persen yang menjadi siswa reguler, dan berapa persen yang tidak punya hasil akhir tercatat? Hasilnya untuk menentukan kebutuhan fitur follow-up trial.

Jawaban ringkas ada di [`reports/temuan_rekomendasi.md`](reports/temuan_rekomendasi.md).

## Sumber data

| Data | Jenis | Keterangan |
|---|---|---|
| Spreadsheet "Jadwal Siswa Sunar Sanggita" (Google Sheets) | **Data primer** dari UMKM | Jadwal mingguan, Database Siswa, Follow Up Trial, Data Pengajar. Diekspor ke file Excel (`.xlsx`); file tidak disimpan maupun di-commit di repo karena berisi data pribadi. |
| `data/intent/intent_dataset.csv` | **Data sintetis** | Dibuat dari template oleh `scripts/make_intent_dataset.py`. Diberi label `sintetis`; bukan pesan asli. |
| `data/raw/`, `data/processed/`, `models/` | **DATA DUMMY** | Dibuat tim oleh `src/data/generate_dummy_data.py`; hanya untuk bagian "Pelengkap: analisis kehadiran". |

Library: pandas, openpyxl, matplotlib, scikit-learn, Streamlit, Plotly (lihat `requirements.txt`). Uji statistik memakai R 4.5 (base R, tanpa paket tambahan).

Spreadsheet UMKM ini data asli, disamarkan sebelum masuk repo, dan dipakai dengan izin lisan dari pemilik UMKM (tanggal izin tidak dicatat). Jadwal yang dianalisis adalah periode November 2026.

Bagian "Pelengkap: analisis kehadiran" di bawah memakai **data dummy** yang terpisah.

## Struktur folder

```
data-science/
├── src/ssg_data.py              # semua logika cleaning dan analisis (dipakai notebook, skrip, dasbor)
├── src/data/, src/features/, src/models/, src/visualization/   # pelengkap DATA DUMMY
├── notebooks/
│   ├── 01_wrangling.ipynb       # gather, assess, clean, validasi -> data/clean + laporan validasi
│   ├── 02_analysis.ipynb        # jawaban 4 pertanyaan bisnis
│   ├── 03_churn_model.ipynb     # baseline model risiko berhenti
│   └── 01_data_wrangling.ipynb, 02_eda.ipynb, 03_modeling.ipynb   # pelengkap DATA DUMMY
├── scripts/
│   ├── make_intent_dataset.py   # dataset intent untuk tim Gen AI
│   ├── uji_statistik.R          # uji statistik temuan (base R)
│   └── check_pii.py             # cek kebocoran nama/nomor sebelum commit
├── dashboard/app.py             # dasbor Streamlit
├── data/
│   ├── clean/                   # CSV bersih, sudah dianonimkan
│   ├── intent/                  # dataset intent
│   ├── raw/, processed/         # DATA DUMMY
│   └── data_dictionary.md
├── models/                      # model .pkl dan metrics.json (DATA DUMMY)
├── references/                  # kamus data dan pertanyaan bisnis DATA DUMMY
├── reports/
│   ├── temuan_rekomendasi.md
│   ├── validasi_data.md         # dihasilkan otomatis
│   ├── uji_statistik.md         # dihasilkan otomatis oleh uji_statistik.R
│   └── figures/
└── tests/                       # pytest; dijalankan juga di CI (job data-science)
    ├── test_ssg_data.py         # parser
    ├── test_pipeline.py         # build_all dengan Excel sintetis, cek PII, beban & bentrok guru, split intent
    ├── conftest.py              # setelan bersama untuk tes
    ├── test_dashboard.py        # smoke test dasbor (Streamlit AppTest)
    └── test_db.py               # mode database: query, zona waktu, role baca-saja (butuh Postgres tes)
```

## Cara menjalankan

### Lokal

```bash
cd data-science
python -m venv .venv
.venv/Scripts/activate            # Windows; macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# Buat file .env (tidak di-commit) berisi:
#    DS_SALT=<teks acak panjang>        # salt anonimisasi; minta ke anggota DS agar ID konsisten
#    SSG_TEACHER_MAP=<path peta_pengajar.json>  # peta nama ke kode pengajar, simpan DI LUAR repo; minta ke anggota DS
#    SSG_SOURCE=<path file .xlsx>       # ekspor spreadsheet (File > Download > Microsoft Excel), simpan DI LUAR repo
python -m pytest -q tests          # tidak butuh .env maupun Excel asli
python scripts/make_intent_dataset.py
streamlit run dashboard/app.py
```

Data bersih (`data/clean/`) dan `reports/validasi_data.md` dihasilkan oleh notebook 01. Buka notebook dari folder `notebooks/` dengan Jupyter atau VS Code, lalu jalankan berurutan: 01 (data bersih), 02 (analisis), 03 (model). Setelah spreadsheet berubah, jalankan ulang notebook 01 sebelum yang lain.

Uji statistik (opsional, butuh R 4.5; tidak perlu paket tambahan). Jalankan setelah notebook 01:

```bash
"C:/Program Files/R/R-4.5.2/bin/Rscript.exe" scripts/uji_statistik.R   # atau: Rscript scripts/uji_statistik.R bila R ada di PATH
```

Skrip hanya membaca `data/clean/*.csv`, lalu menulis `reports/uji_statistik.md` yang juga memuat cek silang angka dengan notebook 02.

### Google Colab

Tidak perlu Google Drive. Buka notebook di Colab (*File > Upload notebook*), lalu jalankan cell setup: tombol **Choose files** akan muncul. Pilih file yang diminta (boleh sekaligus):

| Notebook | File yang diunggah |
|---|---|
| `01_wrangling.ipynb` | `src/ssg_data.py`, `peta_pengajar.json` (minta ke anggota DS), dan file Excel jadwal (`.xlsx`, dari spreadsheet: *File > Download > Microsoft Excel*). File Excel hanya disimpan di memori. |
| `02_analysis.ipynb`, `03_churn_model.ipynb` | `src/ssg_data.py` dan kelima CSV di `data/clean/` |

- Notebook 01 memakai `DS_SALT` dari menu **Secrets** (ikon kunci). Bila secret tidak ada, notebook memintanya lewat input tersembunyi yang tidak tersimpan di output. `DS_SALT` yang dikosongkan diganti salt acak: cukup untuk mencoba, tetapi ID siswa tidak cocok dengan `data/clean` di repo.
- Hasil (CSV, grafik, laporan) tersimpan di `/content/data-science` dan hilang saat runtime berhenti. Unduh lewat panel Files bila perlu. Data yang akan di-commit sebaiknya dihasilkan dari notebook 01 di lokal.

Dasbor Streamlit tidak berjalan di Colab. Jalankan secara lokal, atau lihat versi yang ter-deploy di VPS.

### Deploy dasbor (VPS, bersama aplikasi utama)

Dasbor ikut stack produksi sebagai service `dashboard` di `docker-compose.yml` (image: `dashboard/Dockerfile`) dan di-deploy oleh `.github/workflows/deploy.yml` setiap push ke `main`. Alamatnya `https://<APP_DOMAIN>/analitik`, dilindungi basic auth Traefik.

Sekali saja sebelum merge ke `main`: buat secret `DASHBOARD_BASIC_AUTH` di GitHub Environment `production` berisi baris htpasswd bcrypt, mis. hasil `htpasswd -nbB admin '<password>'` atau `python -c "import bcrypt; print('admin:' + bcrypt.hashpw(b'<password>', bcrypt.gensalt()).decode())"`. Tanpa secret ini `docker compose` menolak jalan dan deploy gagal (sengaja, agar dasbor tidak pernah terbuka tanpa login).

- Image hanya berisi file di whitelist `.dockerignore` (`src/`, `dashboard/`, `data/clean/`, `reports/validasi_data.md`). `.env` dan Excel mentah tidak ikut.
- **Sumber data**: database aplikasi, atau CSV `data/clean/` bawaan repo bila database tidak diset. Bila database tidak terjangkau, dasbor menampilkan pesan dan memakai CSV.
- **Mode database** membaca satu minggu (Senin-Minggu, WITA) yang dipilih di panel kiri, di-cache 5 menit. Query ada di `src/ssg_data.py` (`_DB_QUERIES`, `load_db`) dan hanya memakai kolom non-pribadi.
- Menyalakan mode database (sekali, oleh admin VPS):
  1. Buat role baca-saja dengan hak akses per kolom (tidak bisa membaca nama, nomor WA, alamat, catatan, password):
     `docker compose exec -T postgres psql -U sunar -d sunar_sanggita -v password='<password>' < data-science/scripts/dashboard_readonly_role.sql`
  2. Isi secret `DASHBOARD_DATABASE_URL` di Environment `production`: `postgresql://ssg_dashboard:<password>@sunarsanggita-db:5432/sunar_sanggita`, lalu deploy ulang.
  3. Jalankan ulang langkah 1 bila `_DB_QUERIES` memakai kolom baru.
- Tes mode database (`tests/test_db.py`) memakai Postgres sekali pakai dengan migrasi backend, tidak pernah database produksi. Di CI otomatis; di lokal set `SSG_TEST_DATABASE_URL` ke database yang namanya memuat `test` (tabelnya dikosongkan).
- Cek lokal dengan flag yang sama seperti di image: `streamlit run dashboard/app.py --server.baseUrlPath=analitik`, lalu buka `http://localhost:8501/analitik`.

## Pelengkap: analisis kehadiran (DATA DUMMY)

> **DATA DUMMY.** Semua baris, angka, dan pola di bagian ini dirancang tim. Ini **bukan temuan tentang Sunar Sanggita** dan jangan dipakai sebagai dasar keputusan bisnis.

Kehadiran dan pengingat belum pernah dicatat UMKM, jadi alur analisisnya disiapkan dengan data buatan. Dari spreadsheet hanya struktur yang dijadikan acuan (cabang, alat musik, jam les).

Pertanyaan bisnisnya ada di [`references/pertanyaan_bisnis_smart.md`](references/pertanyaan_bisnis_smart.md), dijawab di `notebooks/02_eda.ipynb`. Termasuk pertanyaan pengingat WhatsApp:

> Berapa persentase sesi yang tidak dihadiri pada sesi dengan pengingat H-1 dibandingkan tanpa pengingat, selama Juli 2025 – November 2026? Hasilnya sebagai dasar menentukan apakah pengingat otomatis dikirim ke semua siswa.

Kamus data: [`references/DATA_DICTIONARY.md`](references/DATA_DICTIONARY.md).

### Cara data dibuat

- Mengikuti `backend/prisma/schema.prisma`: nama file = nama tabel, nama kolom dan enum sama.
- numpy dan pandas, seed 42. Sesi Juli 2025 – November 2026, trial Juli 2025 – Oktober 2026, zona WITA.
- 3 studio, 9 pengajar (`T01`–`T09`), jam 14.00–20.00, durasi 30/40/60 menit, sekitar 10% sesi les ke rumah.
- Sekitar 2% data sengaja dibuat kotor (duplikat, enum tidak seragam, format berbeda, nilai kosong).

### Pola yang ditanam

| Pola | Hasil di data dummy |
|---|---|
| Tidak hadir: pengingat terkirim vs tidak | 10% vs 22% |
| Lanjut les: follow-up vs tidak | 45% vs 17% |
| Tidak hadir lebih sering: mulai ≥ 19.00, akhir pekan, riwayat tidak hadir | 21% vs 13%; 20% vs 13%; 16% vs 9% |
| Jam 14.00–15.00 dan Kerobokan lebih sepi | okupansi 43–49% pada jam itu; Kerobokan 70% |
| T01, T03, T05, T07 kelebihan beban | 22,6–22,9 sesi/minggu (batas 25) |

### Model

Split berdasarkan waktu. Model dipilih dari F1 validasi, lalu dinilai sekali pada data uji.

| Data uji | Model | F1 | Recall | Precision |
|---|---|---|---|---|
| Tidak hadir (Sep–Nov 2026, 3.686 sesi) | **Logistic Regression** (dipakai) | 0,364 | 0,620 | 0,258 |
| | Random Forest | 0,366 | 0,606 | 0,262 |
| | Pembanding: semua ditebak tidak hadir | 0,265 | 1,000 | 0,153 |
| Konversi trial (Jul–Okt 2026, 163 trial) | Logistic Regression | 0,574 | 0,755 | 0,462 |
| | **Random Forest** (dipakai) | 0,562 | 0,694 | 0,472 |
| | Pembanding: semua ditebak lanjut | 0,462 | 1,000 | 0,301 |

### Batasan model

- Presisi rendah: hanya untuk memprioritaskan pengingat, bukan menjatuhkan sanksi atau membatalkan sesi.
- Keluaran `predict_proba` adalah skor peringkat, bukan peluang sebenarnya (`class_weight="balanced"`).
- File `.pkl` butuh `scikit-learn==1.9.1`. Muat hanya file dari repo ini.
- Model **belum terhubung ke aplikasi** dan **perlu dilatih ulang dengan data nyata**.

### Cara menjalankan

Dari folder `data-science/` (`clean_data.py` membaca `../backend/prisma/schema.prisma`):

```bash
python src/data/generate_dummy_data.py     # data/raw/
python src/data/clean_data.py              # data/interim/ dan data/processed/
python src/visualization/visualize.py      # reports/figures/
python src/models/train_model.py           # models/
python src/models/predict_model.py --tanggal 2026-11-28   # risiko tidak hadir
python src/models/predict_model.py --trial 2026-10-01     # peluang lanjut trial
```

## Privasi (wajib)

- Jangan simpan Excel mentah di repo, dan jangan commit file `.env` atau salt. Semua file `*.xlsx` di-ignore git.
- Nama dan nomor HP diganti `student_id`/`family_id` hasil hash ber-salt. Catatan bebas dan alamat tidak ikut ke data bersih.
- Notebook hanya menampilkan agregat atau data yang sudah dianonimkan.
- Nama pengajar diganti kode `G01`, `G02`, dan seterusnya. Peta nama ke kode disimpan di luar repo (`SSG_TEACHER_MAP`). Kode `T01`–`T09` milik data dummy dan tidak ada hubungannya.
- Catatan admin asli tidak disimpan di repo. Nama dan catatan lama masih ada di riwayat Git.
- Sebelum commit, jalankan `python scripts/check_pii.py`. Skrip ini keluar dengan kode 1 bila menemukan nama siswa atau nomor HP di file mana pun.

## Keterbatasan

- Jadwal hanya satu periode (November 2026); tidak menggambarkan perubahan antarminggu.
- 133 dari 144 sesi tidak mencatat durasi dan diasumsikan 60 menit.
- Jumlah ruang tiap cabang dan durasi standar les belum dikonfirmasi PIC.
- Tidak ada data kehadiran.
- Model siswa berhenti (`notebooks/03_churn_model.ipynb`) belum layak dipakai.

## Hasil untuk tim lain

| Untuk | File | Cara pakai |
|---|---|---|
| Backend | `data/clean/*.csv`, `data/data_dictionary.md` | Bahan import/seed setelah schema direvisi (issue #2). Nomor HP sudah dinormalisasi di pipeline, tetapi CSV tidak memuat nomor asli. Untuk import data nyata, jalankan `src/ssg_data.py` di lingkungan admin dengan Excel mentah. |
| Gen AI | `data/intent/intent_dataset.csv` | Latih dengan `split == "train"`, uji dengan `split == "test"`. Kolom `template_id` menjamin tidak ada kebocoran template. Versi terbaru: 479 train / 218 test, dengan kolom baru `subtopik`. |
| Admin / PIC | Dasbor Streamlit | Angka mengikuti database aplikasi; pilih minggu di panel kiri. |

## Pemetaan checklist Data Science

| Checklist | Bukti |
|---|---|
| Identifikasi masalah dan peran data | Bagian "Masalah dan peran data" di README ini |
| Pertanyaan bisnis | Bagian "Pertanyaan bisnis" |
| Data wrangling lengkap | `notebooks/01_wrangling.ipynb`, `src/ssg_data.py` |
| Analisis menjawab pertanyaan | `notebooks/02_analysis.ipynb`, `reports/uji_statistik.md` |
| Temuan dan rekomendasi | `reports/temuan_rekomendasi.md` |
| Data siap pakai + penjelasan | `data/clean/`, `data/data_dictionary.md`, bagian "Hasil untuk tim lain" |
| Cek ketepatan data | `reports/validasi_data.md`, `reports/uji_statistik.md` (cek silang + uji signifikansi), `tests/` (pytest, jalan di CI), `scripts/check_pii.py` |
| *Opsional:* dasbor interaktif, indikator + filter | `dashboard/app.py` (sumber: database aplikasi, atau CSV) |
| *Opsional:* data primer diprioritaskan | Analisis memakai spreadsheet UMKM; data sintetis/dummy hanya untuk dataset intent dan bagian pelengkap DATA DUMMY, masing-masing diberi label |
| *Opsional:* dataset untuk model AI, pelabelan, kamus data, split tanpa kebocoran | `data/intent/`, `scripts/make_intent_dataset.py` |
| *Opsional:* model prediksi, evaluasi pada data uji, perbandingan model, feature engineering + evaluasi pengaruhnya | `notebooks/03_churn_model.ipynb` (bagian "Evaluasi feature engineering": ablation 25 fold) |
| *Opsional:* integrasi dasbor ke web | Sebagian: dasbor di-deploy di `/analitik` pada domain aplikasi (service `dashboard`); tautan/menu dari frontend admin belum |
