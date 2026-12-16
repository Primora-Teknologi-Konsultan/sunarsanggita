# Data Science: Sunar Sanggita

## Masalah dan peran data

Sunar Sanggita mengelola jadwal les musik secara manual di Google Sheets dan grup WhatsApp, tanpa validasi. Akibatnya sering terjadi jadwal ganda (double booking) dan kelebihan kapasitas ruang. Bagian Data Science mengolah spreadsheet jadwal UMKM untuk:

- mengukur seberapa padat jadwal dan di mana risiko kelebihan kapasitas terjadi, sebagai acuan kuota ruang di aplikasi;
- menyediakan data bersih untuk tim backend (bahan import) dan dasbor;
- menyiapkan dataset pesan berlabel untuk model klasifikasi intent tim Gen AI.

## Pertanyaan bisnis

1. Hari, jam, dan cabang/ruang mana yang paling padat dan berisiko melebihi kapasitas?
2. Bagaimana beban mengajar tiap pengajar?
3. Bagaimana gambaran murid aktif dibandingkan murid yang berhenti?
4. Berapa banyak trial yang berlanjut menjadi murid reguler?

Jawaban ringkas ada di [`reports/temuan_rekomendasi.md`](reports/temuan_rekomendasi.md).

## Sumber data

| Data | Jenis | Keterangan |
|---|---|---|
| Spreadsheet "Jadwal Siswa Sunar Sanggita" (Google Sheets) | **Data primer** dari UMKM | Jadwal mingguan, Database Siswa, Follow Up Trial, Data Pengajar. Diekspor ke file Excel (`.xlsx`); file tidak disimpan maupun di-commit di repo karena berisi data pribadi. |
| `data/intent/intent_dataset.csv` | **Data sintetis** | Dibuat dari template oleh `scripts/make_intent_dataset.py`. Diberi label `sintetis`; bukan pesan asli. |
| `data/intent/catatan_admin_berlabel.csv` | Data primer, dianonimkan | Catatan admin dari kolom Catatan; label otomatis, perlu review manual. |

Library: pandas, openpyxl, matplotlib, scikit-learn, Streamlit, Plotly (lihat `requirements.txt`). Uji statistik memakai R 4.5 (base R, tanpa paket tambahan).

## Struktur folder

```
data-science/
├── src/ssg_data.py              # semua logika cleaning dan analisis (dipakai notebook, skrip, dasbor)
├── notebooks/
│   ├── 01_wrangling.ipynb       # gather, assess, clean, validasi -> data/clean + laporan validasi
│   ├── 02_analysis.ipynb        # jawaban 4 pertanyaan bisnis
│   └── 03_churn_model.ipynb     # baseline model risiko berhenti
├── scripts/
│   ├── make_intent_dataset.py   # dataset intent untuk tim Gen AI
│   ├── uji_statistik.R          # uji statistik temuan (base R)
│   └── check_pii.py             # cek kebocoran nama/nomor sebelum commit
├── dashboard/app.py             # dasbor Streamlit
├── data/
│   ├── clean/                   # CSV bersih, sudah dianonimkan
│   ├── intent/                  # dataset intent
│   └── data_dictionary.md
├── reports/
│   ├── temuan_rekomendasi.md
│   ├── validasi_data.md         # dihasilkan otomatis
│   ├── uji_statistik.md         # dihasilkan otomatis oleh uji_statistik.R
│   └── figures/
└── tests/                       # pytest; dijalankan juga di CI (job data-science)
    ├── test_ssg_data.py         # parser
    ├── test_pipeline.py         # build_all dengan Excel sintetis, cek PII, beban & bentrok guru, split intent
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
| `01_wrangling.ipynb` | `src/ssg_data.py` dan file Excel jadwal (`.xlsx`, dari spreadsheet: *File > Download > Microsoft Excel*). File Excel hanya disimpan di memori. |
| `02_analysis.ipynb`, `03_churn_model.ipynb` | `src/ssg_data.py` dan kelima CSV di `data/clean/` |

- Notebook 01 memakai `DS_SALT` dari menu **Secrets** (ikon kunci). Bila secret tidak ada, notebook memintanya lewat input tersembunyi yang tidak tersimpan di output. `DS_SALT` yang dikosongkan diganti salt acak: cukup untuk mencoba, tetapi ID siswa tidak cocok dengan `data/clean` di repo.
- Hasil (CSV, grafik, laporan) tersimpan di `/content/data-science` dan hilang saat runtime berhenti. Unduh lewat panel Files bila perlu. Data yang akan di-commit sebaiknya dihasilkan dari notebook 01 di lokal.

Dasbor Streamlit tidak berjalan di Colab. Jalankan secara lokal, atau lihat versi yang ter-deploy di VPS.

### Deploy dasbor (VPS, bersama aplikasi utama)

Dasbor ikut stack produksi sebagai service `dashboard` di `docker-compose.yml` (image: `dashboard/Dockerfile`) dan di-deploy oleh `.github/workflows/deploy.yml` setiap push ke `main`. Alamatnya `https://<APP_DOMAIN>/analitik`, dilindungi basic auth Traefik.

Sekali saja sebelum merge ke `main`: buat secret `DASHBOARD_BASIC_AUTH` di GitHub Environment `production` berisi baris htpasswd bcrypt, mis. hasil `htpasswd -nbB admin '<password>'` atau `python -c "import bcrypt; print('admin:' + bcrypt.hashpw(b'<password>', bcrypt.gensalt()).decode())"`. Tanpa secret ini `docker compose` menolak jalan dan deploy gagal (sengaja, agar dasbor tidak pernah terbuka tanpa login).

- Image hanya berisi file di whitelist `.dockerignore` (`src/`, `dashboard/`, `data/clean/`, `reports/validasi_data.md`). `.env` dan Excel mentah tidak ikut.
- **Sumber data** (urutan prioritas): Excel yang diunggah di panel kiri (diproses di memori, tidak disimpan) > database aplikasi > CSV `data/clean/` bawaan repo. Bila database tidak terjangkau, dasbor menampilkan pesan dan memakai CSV.
- **Mode database** membaca satu minggu (Senin-Minggu, WITA) yang dipilih di panel kiri, di-cache 5 menit. Query ada di `src/ssg_data.py` (`_DB_QUERIES`, `load_db`) dan hanya memakai kolom non-pribadi.
- Menyalakan mode database (sekali, oleh admin VPS):
  1. Buat role baca-saja dengan hak akses per kolom (tidak bisa membaca nama, nomor WA, alamat, catatan, password):
     `docker compose exec -T postgres psql -U sunar -d sunar_sanggita -v password='<password>' < data-science/scripts/dashboard_readonly_role.sql`
  2. Isi secret `DASHBOARD_DATABASE_URL` di Environment `production`: `postgresql://ssg_dashboard:<password>@sunarsanggita-db:5432/sunar_sanggita`, lalu deploy ulang.
  3. Jalankan ulang langkah 1 bila `_DB_QUERIES` memakai kolom baru.
- Tes mode database (`tests/test_db.py`) memakai Postgres sekali pakai dengan migrasi backend, tidak pernah database produksi. Di CI otomatis; di lokal set `SSG_TEST_DATABASE_URL` ke database yang namanya memuat `test` (tabelnya dikosongkan).
- Cek lokal dengan flag yang sama seperti di image: `streamlit run dashboard/app.py --server.baseUrlPath=analitik`, lalu buka `http://localhost:8501/analitik`.

## Privasi (wajib)

- Jangan simpan Excel mentah di repo, dan jangan commit file `.env` atau salt. Semua file `*.xlsx` di-ignore git.
- Nama dan nomor HP diganti `student_id`/`family_id` hasil hash ber-salt. Catatan bebas dan alamat tidak ikut ke data bersih.
- Notebook hanya menampilkan agregat atau data yang sudah dianonimkan.
- Sebelum commit, jalankan `python scripts/check_pii.py`. Skrip ini keluar dengan kode 1 bila menemukan nama siswa atau nomor HP di file mana pun.

## Hasil untuk tim lain

| Untuk | File | Cara pakai |
|---|---|---|
| Backend | `data/clean/*.csv`, `data/data_dictionary.md` | Bahan import/seed setelah schema direvisi (issue #2). Nomor HP sudah dinormalisasi di pipeline, tetapi CSV tidak memuat nomor asli. Untuk import data nyata, jalankan `src/ssg_data.py` di lingkungan admin dengan Excel mentah. |
| Gen AI | `data/intent/intent_dataset.csv` | Latih dengan `split == "train"`, uji dengan `split == "test"`. Kolom `template_id` menjamin tidak ada kebocoran template. Versi terbaru: 479 train / 218 test, dengan kolom baru `subtopik`. |
| Admin / PIC | Dasbor Streamlit | Unggah Excel jadwal terbaru di panel kiri untuk memperbarui angka. |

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
| *Opsional:* dasbor interaktif, indikator + filter, unggah file | `dashboard/app.py` (sumber: unggahan Excel, database aplikasi, atau CSV) |
| *Opsional:* data primer diprioritaskan | Analisis memakai spreadsheet UMKM; data sintetis hanya untuk dataset intent dan diberi label |
| *Opsional:* dataset untuk model AI, pelabelan, kamus data, split tanpa kebocoran | `data/intent/`, `scripts/make_intent_dataset.py` |
| *Opsional:* model prediksi, evaluasi pada data uji, perbandingan model, feature engineering + evaluasi pengaruhnya | `notebooks/03_churn_model.ipynb` (bagian "Evaluasi feature engineering": ablation 25 fold) |
| *Opsional:* integrasi dasbor ke web | Sebagian: dasbor di-deploy di `/analitik` pada domain aplikasi (service `dashboard`); tautan/menu dari frontend admin belum |
