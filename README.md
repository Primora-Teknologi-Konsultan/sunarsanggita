# Sunar Sanggita Music (A26-CS143)

Proyek Capstone Asah 2026 untuk Sunar Sanggita Music, UMKM les musik modern dan tradisional Bali.

Jadwal les saat ini dikelola manual lewat WhatsApp dan Google Sheets, sehingga bisa terjadi jadwal ganda dan kelebihan kapasitas ruangan. Aplikasi web ini mengelola jadwal dengan validasi bentrok dan kuota, mencatat konfirmasi dan pengingat, serta menyediakan dashboard pengajar yang dapat dipakai dengan screen reader. Pengguna utamanya admin operasional dan pengajar, yang sebagian besar penyandang disabilitas netra.

## Masalah yang diselesaikan model AI

- **Pengguna sasaran:** admin operasional Sunar Sanggita yang menerima pesan WhatsApp dari orang tua atau murid, serta pengajar yang memeriksa jadwalnya.
- **Sebelum ada solusi:** jadwal dikelola manual lewat WhatsApp dan Google Sheets. Sehari sebelum jadwal (H-1), admin mengingatkan dan mengonfirmasi apakah murid akan hadir. Admin sering lupa melakukannya.
- **Solusi:** sistem menjadwalkan pengingat otomatis sehingga tidak bergantung pada ingatan admin (pengiriman ke WhatsApp memerlukan WAHA). Model AI mengelompokkan pesan balasan menjadi `daftar`, `izin_batal`, `jadwal_ulang`, `tanya_jadwal`, atau `lainnya`, lalu menandai pesan yang perlu diperiksa admin. Hasil klasifikasi tersimpan di database dan belum ditampilkan di aplikasi web.
- **Konfirmasi kehadiran:** balasan "hadir" dari wali otomatis mengubah status konfirmasi, bila hanya satu jadwal dalam 48 jam menunggu jawaban. Bagian ini memakai pencocokan kata, bukan model AI.
- **Fitur Generative AI:** `ai-service` menyediakan ringkasan jadwal harian lewat OpenAI API (`POST /ai/schedule-summary`). Endpoint ini belum dipanggil oleh aplikasi web.

## Struktur proyek

| Folder | Isi | Teknologi | Dokumentasi |
| --- | --- | --- | --- |
| `frontend/` | Aplikasi web admin dan pengajar | React, Vite, Tailwind CSS, shadcn/ui, Axios | [README.md](frontend/README.md) |
| `backend/` | REST API, penjadwalan, notifikasi | Node.js, Express, TypeScript, Prisma, PostgreSQL | [README.md](backend/README.md), [API_CONTRACT.md](backend/API_CONTRACT.md) |
| `ai-service/` | Klasifikasi intent pesan dan ringkasan jadwal | Python, FastAPI, scikit-learn, OpenAI API | [README.md](ai-service/README.md) |
| `data-science/` | Pengolahan data, analisis, dasbor | pandas, scikit-learn, Streamlit | [README.md](data-science/README.md) |

## Model Machine Learning

| Model | Lokasi di repo |
| --- | --- |
| Klasifikasi intent | `ai-service/artifacts/intent_model.joblib` |
| Risiko tidak hadir (data dummy) | `data-science/models/no_show_model.pkl` |
| Konversi trial (data dummy) | `data-science/models/trial_model.pkl` |

Tautan unduh (Google Drive): **https://drive.google.com/drive/folders/1G6HInRpu61EOdIX-QL2Ml_v-mkWbsNyh?usp=drive_link**

Model intent dimuat otomatis oleh `ai-service` (variabel `MODEL_PATH`, default `artifacts/intent_model.joblib`). Jika mengunduh dari Drive, letakkan file pada lokasi di atas. File `.pkl` butuh `scikit-learn==1.9.1`; muat hanya file dari repo ini.

## Sumber data, library, dan layanan

| Sumber | Dipakai untuk | Keterangan |
| --- | --- | --- |
| Spreadsheet jadwal Sunar Sanggita | Analisis data science dan dasbor | Data asli UMKM, disamarkan sebelum masuk repo; izin lisan dari pemilik |
| `ai-service/data/intent_dataset.csv` | Melatih dan menguji model intent | Data sintetis buatan tim |
| `data-science/data/raw/`, `processed/` | Model kehadiran dan konversi trial | Data dummy buatan tim |
| OpenAI API | Ringkasan jadwal | Layanan berbayar, perlu `OPENAI_API_KEY` |
| WAHA | Pengiriman pesan WhatsApp | Opsional |
| scikit-learn, pandas, NumPy, SciPy, joblib | Model ML | Open source |
| FastAPI, Pydantic, Uvicorn, OpenAI Python SDK | `ai-service` | Open source |
| Express, Prisma, Joi, PostgreSQL | `backend` | Open source |
| React, Vite, Tailwind CSS, Radix UI, shadcn/ui, Axios | `frontend` | Open source |
| Streamlit, Plotly, Matplotlib, openpyxl | Dasbor dan analisis | Open source |

## Setup environment

Kebutuhan: Git, Docker, Node.js 24, Python 3.13 (`ai-service`) dan Python 3.12 (`data-science`).

```bash
git clone https://github.com/Primora-Teknologi-Konsultan/sunarsanggita.git
cd sunarsanggita
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp ai-service/.env.example ai-service/.env
```

Isi nilai berikut. Jangan commit file `.env`.

| File | Variabel | Keterangan |
| --- | --- | --- |
| `backend/.env` | `JWT_SECRET` | Teks acak minimal 32 karakter |
| `backend/.env` | `AI_SERVICE_BASE_URL` | `http://localhost:8000` |
| `backend/.env` | `AI_SERVICE_TOKEN` | Sama dengan `INTERNAL_API_KEY` |
| `ai-service/.env` | `INTERNAL_API_KEY` | Teks acak buatan sendiri |
| `ai-service/.env` | `OPENAI_API_KEY` | Opsional. Jika kosong, ringkasan memakai template |

Integrasi WhatsApp (WAHA) opsional; lihat [backend/README.md](backend/README.md). Tanpa konfigurasi WAHA, pesan tidak dikirim ke WhatsApp.

## Cara menjalankan aplikasi

Jalankan tiap layanan di terminal terpisah, mulai dari folder utama proyek. Perintah di bawah untuk macOS/Linux; di Windows aktifkan virtual environment dengan `.venv\Scripts\activate`.

### 1. Database dan backend (port 3000)

```bash
cd backend
npm ci
docker compose up -d postgres
npx prisma generate
npx prisma migrate deploy
npm run db:seed      # data demo
npm run dev
```

Cek: `http://localhost:3000/api/health`. Akun demo ada di [backend/README.md](backend/README.md).

### 2. AI service (port 8000)

```bash
cd ai-service
python3.13 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r requirements-ml.txt
uvicorn app.main:app --env-file .env --port 8000
```

Cek: `http://localhost:8000/health`.

### 3. Frontend (port 5173)

```bash
cd frontend
npm ci
npm run dev
```

Buka `http://localhost:5173`.

### 4. Dasbor data science (opsional, port 8501)

```bash
cd data-science
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r dashboard/requirements.txt
streamlit run dashboard/app.py
```

Buka `http://localhost:8501`. Tanpa `DASHBOARD_DATABASE_URL`, dasbor memakai CSV anonim di `data-science/data/clean/`.

## Pengujian

Jalankan di folder masing-masing.

| Folder | Perintah |
| --- | --- |
| `backend/` | `npm run typecheck` dan `npm test` (butuh PostgreSQL) |
| `ai-service/` | `python -m pytest -q` |
| `data-science/` | `pip install "pytest>=8" "openpyxl>=3.1"`, lalu `python -m pytest -q tests` |
| `frontend/` | `npm run lint` dan `npm run build` |

## Deployment

Push ke `main` menjalankan CI, lalu `.github/workflows/deploy.yml` men-deploy `docker-compose.yml` di root ke VPS (Traefik lewat jaringan `coolify`). File compose ini khusus server, bukan untuk menjalankan proyek di lokal.

## Tim

| Nama | Peran |
| --- | --- |
| Aulia Agustina Saputri | AI Full-Stack Developer |
| Rifat Furoozan | AI Full-Stack Developer |
| Muhammad An'nurofiq | Next Gen AI Engineer |
| Rifki Aditya Nugroho | Next Gen AI Engineer |
| Abdur Rozaq | Data Science Specialist |
| Primo Putra Ramadhan | Data Science Specialist |
