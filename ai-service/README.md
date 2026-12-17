# Sunar Sanggita AI Service

Layanan FastAPI untuk menghasilkan ringkasan jadwal harian berbahasa Indonesia yang ringkas dan ramah *screen reader* bagi pengajar Sunar Sanggita Music.

## Cara Menjalankan

1. Masuk ke folder `ai-service/` dan buat virtual environment:

   ```powershell
   cd ai-service
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

2. Salin `.env.example` menjadi `.env` (jangan pernah commit `.env`):

   ```powershell
   Copy-Item .env.example .env
   ```

3. Isi variabel environment yang diperlukan:
   - `INTERNAL_API_KEY`: wajib diisi untuk otorisasi header `X-Internal-Key`.
   - `OPENAI_API_KEY`: opsional. Jika kosong, endpoint tetap berjalan menggunakan template deterministik (`"sumber": "template"`).
   - `OPENAI_MODEL`: default `gpt-6-luna`.
   - `ALLOWED_INSTRUMENTS` dan `ALLOWED_ROOMS`: daftar nilai yang diizinkan (dipisahkan koma).

4. Jalankan server lokal (memuat `.env`):

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --host 127.0.0.1 --port 8000
   ```

5. *(Opsional)* Jalankan halaman demo UI aksesibel di terminal kedua (mengikat hanya ke `127.0.0.1:8001`):

   ```powershell
   .\.venv\Scripts\python.exe demo_server.py
   ```

   Lalu buka `http://127.0.0.1:8001/` di browser. Server demo ini menyajikan halaman HTML statis di `demo_ui/index.html` dan meneruskan permintaan ke `http://127.0.0.1:8000/ai/schedule-summary` dengan menyisipkan header `X-Internal-Key` dari `.env` di sisi server tanpa mengirimkannya ke browser.

6. Jalankan unit & integration test:

   ```powershell
   .\.venv\Scripts\python.exe -m pytest -v
   ```

## Contoh Request (`curl`)

Health check:

```bash
curl -s http://127.0.0.1:8000/health
```

Ringkasan jadwal harian (ganti `<INTERNAL_API_KEY>` dengan nilai dari environment Anda):

```bash
curl -s -X POST http://127.0.0.1:8000/ai/schedule-summary \
  -H "Content-Type: application/json" \
  -H "X-Internal-Key: <INTERNAL_API_KEY>" \
  -d '{
    "tanggal": "2026-12-06",
    "sesi": [
      {
        "id": "S-01",
        "jam": "09:00",
        "alat": "Gitar",
        "ruang": "Senja",
        "jumlah_murid": 3,
        "tidak_hadir": 0,
        "menunggu_acc": 2
      },
      {
        "id": "S-02",
        "jam": "15:00",
        "alat": "Piano",
        "ruang": "Neon",
        "jumlah_murid": 4,
        "tidak_hadir": 1,
        "menunggu_acc": 0
      }
    ]
  }'
```

## Data yang Dikirim ke OpenAI

Ketika `OPENAI_API_KEY` dikonfigurasi dan `sesi` tidak kosong, layanan memanggil OpenAI Responses API dengan `store=false`, `timeout=10.0`, `max_retries=1`, dan Structured Outputs (`strict=true`). Data yang dikirim **hanya** JSON jadwal non-PII yang sudah terurut jam:

- `tanggal` (`YYYY-MM-DD`)
- Daftar `sesi` berisi: `id`, `jam` (format titik, misalnya `"09.00"`), `alat`, `ruang`, `jumlah_murid`, `tidak_hadir`, dan `menunggu_acc`.

Layanan **tidak** menerima dan **tidak** mengirim nama murid/pengajar, nomor telepon, alamat kunjungan, maupun data pribadi lainnya, serta **tidak** mencatat isi request, prompt, atau respons AI ke log.

## Keterbatasan

- **Validasi daftar tertutup:** `alat` dan `ruang` harus cocok dengan nilai pada `ALLOWED_INSTRUMENTS` dan `ALLOWED_ROOMS` (maksimal 30 sesi per request).
- **Cache in-memory per proses:** Cache hasil AI valid (berdasarkan hash SHA-256 input, model, dan versi prompt) disimpan di memori proses (maks 256 entri) dan hilang saat layanan restart.
- **Fallback deterministik:** Jika `OPENAI_API_KEY` tidak diset, terjadi timeout/error, refusal, atau output model gagal lolos validasi (Markdown, emoji, ID/angka tidak cocok, atau instruksi/saran sisipan), respons otomatis jatuh ke mode `"template"`.
- **Integrasi & container:** Belum dihubungkan ke `backend/` maupun `frontend/`, dan belum memiliki `Dockerfile` khusus di `ai-service/`.

## Kontrak API

### 1. Alur Komunikasi
`backend` memanggil `ai-service` secara internal (server-to-server), lalu `backend` mengirim hasilnya ke `frontend`, dan `frontend` membacakannya menggunakan **Web Speech API** (`window.speechSynthesis`). `frontend` **tidak** memanggil `ai-service` secara langsung.

### 2. Endpoint & Autentikasi

Semua endpoint AI menggunakan header `X-Internal-Key` (`INTERNAL_API_KEY`).

> **Catatan keselarasan konfigurasi:** Nilai `INTERNAL_API_KEY` di `ai-service` harus sama dengan `AI_SERVICE_TOKEN` di `backend` *(nama variabel di backend perlu konfirmasi)*. Hanya nama header yang berubah, dari `Authorization: Bearer` menjadi `X-Internal-Key`. Di jaringan Docker, layanan berjalan pada port `8000`, dan nama host mengikuti nama service di `docker-compose.yml` *(perlu konfirmasi)*.

#### A. `POST /predict/intent`
- **Header:** `Content-Type: application/json`, `X-Internal-Key: <INTERNAL_API_KEY>`
- **Contoh Request:**
  ```json
  {
    "text": "Halo kak, hari ini anak saya izin tidak bisa ikut les karena sakit."
  }
  ```
- **Contoh Response (`200 OK`):**
  ```json
  {
    "text": "Halo kak, hari ini anak saya izin tidak bisa ikut les karena sakit.",
    "cleaned_text": "halo kak hari ini anak saya izin tidak bisa ikut les karena sakit",
    "intent": "izin_tidak_hadir",
    "predicted_label_raw": "izin_tidak_hadir",
    "model_name": "logreg_tfidf_v1",
    "confidence": 0.91,
    "domain_similarity": 0.84,
    "in_vocab_ratio": 0.92,
    "is_out_of_domain": false,
    "needs_manual_review": false,
    "suggested_action": "tandai_izin",
    "ood_reasons": [],
    "message": "Prediksi intent berhasil.",
    "probabilities": {
      "izin_tidak_hadir": 0.91,
      "konfirmasi_hadir": 0.05,
      "reschedule": 0.04
    }
  }
  ```
  *(Field utama yang dibaca backend: `intent` sebagai label klasifikasi dan `model_name` sebagai nama model.)*
- **Fallback:** Jika `is_out_of_domain` atau `needs_manual_review` bernilai `true`, pesan diarahkan ke tinjauan manual.

#### B. `POST /ai/schedule-summary`
- **Header:** `Content-Type: application/json`, `X-Internal-Key: <INTERNAL_API_KEY>`
- **Pemetaan Field Request:**
  - `tanggal`: string `YYYY-MM-DD`
  - `sesi[]`: maksimal 30 item, masing-masing berisi:
    - `id`: string (`^[A-Za-z0-9_-]{1,64}$`, hanya huruf, angka, `-`, `_`, maks 64 karakter)
    - `jam`: string `HH:MM` (24 jam)
    - `alat`: harus ada di `ALLOWED_INSTRUMENTS`
    - `ruang`: harus ada di `ALLOWED_ROOMS`
    - `jumlah_murid`: integer (`0..1000`)
    - `tidak_hadir`: integer (`0..jumlah_murid`)
    - `menunggu_acc`: integer (`0..1000`)
  - **Larangan PII:** Nama murid, alamat, dan nomor telepon **tidak boleh** dikirim; field tambahan ditolak dengan `422`.
  - **Menambah `alat` / `ruang`:** Atur variabel environment `ALLOWED_INSTRUMENTS` dan `ALLOWED_ROOMS` (daftar dipisahkan koma, misalnya `ALLOWED_INSTRUMENTS=Drum,Gitar,Keyboard,Piano,Vocal,Biola`).
- **Contoh Request:**
  ```json
  {
    "tanggal": "2026-12-06",
    "sesi": [
      {
        "id": "S-01",
        "jam": "15:00",
        "alat": "Piano",
        "ruang": "Neon",
        "jumlah_murid": 4,
        "tidak_hadir": 1,
        "menunggu_acc": 0
      }
    ]
  }
  ```
- **Contoh Response (`200 OK`):**
  ```json
  {
    "tanggal": "2026-12-06",
    "ringkasan": "Jadwal tanggal 6 Desember 2026 memiliki 1 sesi. Pukul 15.00, Piano di Neon, 4 murid, 1 tidak hadir, 0 menunggu persetujuan.",
    "sumber": "template"
  }
  ```
  - `ringkasan`: teks polos berbahasa Indonesia siap dibacakan (tanpa Markdown/emoji, format jam `"15.00"`).
  - `sumber`: `"ai"` atau `"template"` — keduanya aman dibacakan dengan cara yang sama.
- **Fallback:** Jika `OPENAI_API_KEY` kosong, terjadi timeout/error OpenAI, atau output gagal validasi, layanan otomatis mengembalikan ringkasan deterministik (`"sumber": "template"`).

### 3. Kode Status HTTP

| Kode | Arti | Keterangan |
| :--- | :--- | :--- |
| `200` | OK | Permintaan berhasil diproses. |
| `401` | Unauthorized | Header `X-Internal-Key` tidak ada atau tidak cocok. |
| `413` | Payload Too Large | Ukuran body melebihi batas `MAX_BODY_BYTES`. |
| `422` | Unprocessable Entity | Payload tidak valid, misalnya `{"detail": "Invalid request payload"}`. |
| `429` | Too Many Requests | Batas laju permintaan (`/ai/schedule-summary`) terlampaui. |
| `503` | Service Unavailable | `INTERNAL_API_KEY` belum diatur (atau model intent belum siap). |

## Keamanan

- Semua endpoint membutuhkan header `X-Internal-Key` kecuali `GET /health`.
- Di `docker-compose.yml`, `ai-service` **wajib** memakai `expose` (bukan `ports`) agar hanya dapat diakses di jaringan internal Docker; jika harus dipublikasikan secara lokal, gunakan `127.0.0.1:8000:8000`.
- Di VPS/produksi, port `8000` tidak boleh terbuka ke internet.
- Dokumentasi `/docs`, `/redoc`, dan `/openapi.json` dimatikan secara bawaan (`ENABLE_DOCS=false`) dan ditolak saat start bila `APP_ENV=production`.
- Jangan menaruh kunci (`INTERNAL_API_KEY`, `AI_SERVICE_TOKEN`, `OPENAI_API_KEY`) di variabel `VITE_*` maupun di kode/GitHub.
- Nilai `INTERNAL_API_KEY` di `ai-service` harus sama dengan `AI_SERVICE_TOKEN` di `backend`.
- Frontend tidak memanggil ai-service secara langsung. Hanya backend yang memanggil, lewat jaringan internal dengan X-Internal-Key. Hasil ringkasan diambil frontend dari endpoint backend dan dibacakan dengan Web Speech API.
