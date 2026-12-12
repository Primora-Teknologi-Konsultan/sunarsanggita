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
