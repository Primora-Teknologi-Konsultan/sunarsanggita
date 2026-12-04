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
└── tests/test_ssg_data.py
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
python tests/test_ssg_data.py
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

Dasbor Streamlit tidak berjalan di Colab. Jalankan secara lokal atau deploy ke Streamlit Community Cloud.

### Deploy dasbor (Streamlit Community Cloud)

1. Jalankan `python scripts/check_pii.py`, lalu commit dan push folder `data-science/` ke GitHub.
2. Masuk ke [share.streamlit.io](https://share.streamlit.io) dengan akun GitHub dan beri akses ke organisasi repo.
3. **Create app**: pilih repo dan branch, lalu isi *Main file path* `data-science/dashboard/app.py`. Dependensi dibaca dari `data-science/dashboard/requirements.txt`.
4. *Advanced settings*: Python 3.12 atau 3.13. *Secrets* (opsional, agar ID hasil unggahan konsisten): `DS_SALT = "<salt>"`.
5. Atur siapa yang boleh melihat aplikasi (publik, atau hanya email yang diundang).

Dasbor membaca `data/clean/` yang ikut di-commit. Untuk memperbarui angka, jalankan ulang pipeline lalu push, atau unggah Excel lewat panel kiri (diproses di memori, tidak disimpan). Untuk disematkan di web tim: `<iframe src="https://<nama-app>.streamlit.app/?embed=true">`.

## Privasi (wajib)

- Jangan simpan Excel mentah di repo, dan jangan commit file `.env` atau salt. Semua file `*.xlsx` di-ignore git.
- Nama dan nomor HP diganti `student_id`/`family_id` hasil hash ber-salt. Catatan bebas dan alamat tidak ikut ke data bersih.
- Notebook hanya menampilkan agregat atau data yang sudah dianonimkan.
- Sebelum commit, jalankan `python scripts/check_pii.py`. Skrip ini keluar dengan kode 1 bila menemukan nama siswa atau nomor HP di file mana pun.

## Hasil untuk tim lain

| Untuk | File | Cara pakai |
|---|---|---|
| Backend | `data/clean/*.csv`, `data/data_dictionary.md` | Bahan import/seed setelah schema direvisi (issue #2). Nomor HP sudah dinormalisasi di pipeline, tetapi CSV tidak memuat nomor asli. Untuk import data nyata, jalankan `src/ssg_data.py` di lingkungan admin dengan Excel mentah. |
| Gen AI | `data/intent/intent_dataset.csv` | Latih dengan `split == "train"`, uji dengan `split == "test"`. Kolom `template_id` menjamin tidak ada kebocoran template. |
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
| Cek ketepatan data | `reports/validasi_data.md`, `reports/uji_statistik.md` (cek silang + uji signifikansi), `tests/test_ssg_data.py`, `scripts/check_pii.py` |
| *Opsional:* dasbor interaktif, indikator + filter, unggah file | `dashboard/app.py` |
| *Opsional:* data primer diprioritaskan | Analisis memakai spreadsheet UMKM; data sintetis hanya untuk dataset intent dan diberi label |
| *Opsional:* dataset untuk model AI, pelabelan, kamus data, split tanpa kebocoran | `data/intent/`, `scripts/make_intent_dataset.py` |
| *Opsional:* model prediksi, evaluasi pada data uji, perbandingan model | `notebooks/03_churn_model.ipynb` |
| *Opsional:* integrasi dasbor ke web | Belum: perlu disepakati dengan tim Full-stack (link atau embed) |
