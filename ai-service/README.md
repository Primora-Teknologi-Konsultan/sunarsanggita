# Sunar Sanggita AI Service

Layanan FastAPI untuk menghasilkan ringkasan jadwal harian berbahasa Indonesia yang ringkas dan ramah *screen reader* bagi pengajar Sunar Sanggita Music, serta mengklasifikasikan *intent* pesan WhatsApp masuk.

## Ringkasan Proyek

Tim membandingkan 9 konfigurasi model klasifikasi teks (Logistic Regression, Calibrated LinearSVC, Complement Naive Bayes, dan Multinomial Naive Bayes dengan variasi fitur `word`/FeatureUnion dan parameter `C`) untuk mengklasifikasikan 5 intent pesan WhatsApp wali murid (`daftar`, `izin_batal`, `jadwal_ulang`, `tanya_jadwal`, `lainnya`). Evaluasi dilakukan pada 77 data uji terpisah dari 284 data latih (total 361 baris, dipisah berdasarkan `template_id` tanpa tumpang tindih) serta 18 contoh pesan di luar domain. Model terpilih `calibrated_svc_word_c1.0` mencapai Accuracy `0,6494`, Macro F1 `0,5755`, dan Weighted F1 `0,5868`. Dengan Triple-Gate OOD (`confidence >= 0,35`, `domain_similarity >= 0,20`, `in_vocab_ratio >= 0,45`), cakupan *in-domain* mencapai `100%` (`77/77`) dan penolakan OOD mencapai `94,44%` (`17/18`). Komponen generatif menggunakan OpenAI Responses API (Structured Outputs, tanpa PII, `store=false`) untuk ringkasan jadwal dengan *fallback* template deterministik. Keterbatasan saat ini: dataset sintetis; kelas `lainnya` memiliki F1 `0,0` (dimitigasi dengan 3 zona keputusan yang meneruskan `confidence < 0,65`, kelas `lainnya`, atau OOD ke admin); dan layanan AI belum di-deploy online.

## Permasalahan & Tujuan

- **Pengguna sasaran *(perlu dikonfirmasi tim)*:** Admin/pemilik tempat les musik Sunar Sanggita dan wali murid yang mengirim pesan lewat WhatsApp (serta pengajar untuk fitur ringkasan jadwal).
- **Kondisi sebelum solusi *(perlu dikonfirmasi tim)*:** Admin membaca dan memilah pesan WhatsApp masuk secara manual, dan pengajar tunanetra membutuhkan ringkasan jadwal harian yang aman dibacakan *screen reader*.
- **Tujuan:** Mengotomatiskan klasifikasi intent pesan WhatsApp (beserta deteksi *out-of-domain*) dan menyusun ringkasan jadwal harian berbahasa Indonesia dalam teks polos.
- **Input:**
  - `POST /predict/intent`: JSON `{"text": "<pesan WhatsApp>"}` (maks 1000 karakter).
  - `POST /ai/schedule-summary`: JSON jadwal non-PII (`tanggal` dan daftar `sesi`).
- **Output:**
  - `POST /predict/intent`: JSON berisi `intent`, `model_name`, `confidence`, `is_out_of_domain`, `needs_manual_review`, `suggested_action`, `ood_reasons`, `message`, dan `probabilities`.
  - `POST /ai/schedule-summary`: JSON berisi `tanggal`, `ringkasan` (teks polos tanpa Markdown/emoji, jam `15.00`), dan `sumber` (`"ai"` atau `"template"`).

## Sumber Dataset, Library, dan API

- **Dataset (`data/intent_dataset.csv`):** 361 baris sintetis (`sumber: sintetis`, dibuat dari skrip `data-science/scripts/make_intent_dataset.py`; detail asal-usul kalimat template *perlu dilengkapi tim DS*).
- **Library utama (`requirements.txt` & `requirements-ml.txt`):** `fastapi>=0.115.0,<1.0.0`, `uvicorn[standard]>=0.30.0,<1.0.0`, `pydantic>=2.9.0,<3.0.0`, `openai>=1.70.0,<3.0.0`, `httpx>=0.27.0,<1.0.0`, `scikit-learn==1.9.1`, `joblib==1.6.0`, `pandas>=3.1.2,<4.0.0`, `numpy>=2.5.5,<3.0.0`, `scipy>=1.18.1,<2.0.0`.
- **API Proprietary:** OpenAI Responses API (`AsyncOpenAI.responses.parse`, `store=false`, `max_output_tokens=800`) hanya untuk ringkasan jadwal, tidak menggantikan model klasifikasi ML.

## Preprocessing Teks (`app/preprocessing.py`)

Fungsi `clean_text(text)` menjalankan langkah berikut secara berurutan:
1. Mengubah teks ke huruf kecil dan menormalisasi whitespace.
2. Menghapus emoji/karakter non-ASCII serta tanda baca/simbol dekoratif (kecuali pola jam seperti `19:30` / `19.30` / `jam 4`).
3. Menormalisasi ekspresi waktu ke format 4 digit (`HHMM`, misalnya `jam 4` → `0400`, `19:30` → `1930`).
4. Memetakan singkatan/slang WhatsApp Indonesia ke bentuk baku (`sy` → `saya`, `blm` → `belum`, `bs` → `bisa`, `krn` → `karena`, `gak` → `tidak`).
5. Menghapus kata sapaan/partikel pengisi (`halo`, `kak`, `ya`) sambil mempertahankan kata negasi penting (`jangan`, `bukan`).

Contoh dari `tests/test_intent_router.py`:
- Sebelum: `"Halo kak, sy blm bs dtg krn gak enak badan jam 4 atau 19:30 ya!"`
- Sesudah (`clean_text`): memuat `"saya"`, `"belum"`, `"bisa"`, `"tidak"`, `"0400"`, `"1930"`, tanpa `"halo"`, `"kak"`, `"ya"`.

## Keseimbangan Kelas & Evaluasi (`data/intent_dataset.csv` & `artifacts/model_metrics.json`)

- **Distribusi 5 kelas (total 361 baris):** `daftar` (`79`), `jadwal_ulang` (`80`), `izin_batal` (`79`), `tanya_jadwal` (`80`), `lainnya` (`43`).
- **Penanganan:** Seluruh model di `train.py` (mis. `train.py:117,130,143`) menggunakan `class_weight="balanced"` (atau penyeimbang kelas sesuai estimator).
- **Split & Pencegahan Kebocoran:** 284 data latih dan 77 data uji dipisah berdasarkan `template_id` (`36` template latih, `10` template uji, `0` tumpang tindih).
- **Augmentasi data:** Tidak ada augmentasi data sintetis tambahan di `train.py` (dataset langsung dibaca dari `data/intent_dataset.csv`).
- **Keterbatasan kelas `lainnya`:** Jumlah data paling sedikit (`43` baris) dan F1 pada data uji `0,0`; dimitigasi dengan zona keputusan (`INTENT_REVIEW_THRESHOLD=0,65`) sehingga semua prediksi `lainnya` atau `confidence < 0,65` diteruskan ke admin (`needs_manual_review=True`).

### Perbandingan 9 Konfigurasi Model (`artifacts/model_metrics.json`)

| Konfigurasi | Accuracy | Macro F1 | Weighted F1 | Lainnya F1 | Cakupan In-Domain | Penolakan OOD | Selection Score |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`calibrated_svc_word_c1.0`** *(terpilih)* | **0,6494** | **0,5755** | **0,5868** | 0,0 | **1,0000** | 0,9444 | **0,7499** |
| `logreg_word_c1.0` | 0,6364 | 0,5686 | 0,5799 | 0,0 | 0,8961 | **1,0000** | 0,7425 |
| `calibrated_svc_fu_c0.5` | 0,6234 | 0,5517 | 0,5627 | 0,0 | 0,9870 | 0,9444 | 0,7331 |
| `calibrated_svc_fu_c1.0` | 0,6234 | 0,5517 | 0,5627 | 0,0 | 0,9870 | 0,9444 | 0,7331 |
| `logreg_fu_c1.0` | 0,6104 | 0,5396 | 0,5504 | 0,0 | 1,0000 | 0,9444 | 0,7276 |
| `logreg_fu_c2.0` | 0,6104 | 0,5396 | 0,5504 | 0,0 | 1,0000 | 0,9444 | 0,7276 |
| `multinomial_nb_fu` | 0,6104 | 0,5396 | 0,5504 | 0,0 | 1,0000 | 0,9444 | 0,7276 |
| `logreg_fu_c0.5` | 0,6104 | 0,5396 | 0,5504 | 0,0 | 0,9740 | 0,9444 | 0,7237 |
| `complement_nb_fu` | 0,6104 | 0,5263 | 0,5366 | 0,0 | 1,0000 | 0,9444 | 0,7229 |

- **Alasan pemilihan & pengaruh hyperparameter:** `calibrated_svc_word_c1.0` dipilih karena mencatat `Accuracy` (`0,6494`), `Macro F1` (`0,5755`), `Weighted F1` (`0,5868`), dan `selection_score` (`0,7499`) tertinggi dengan cakupan *in-domain* `100%` (`77/77`). Penambahan fitur char n-gram (`fu`) menurunkan Accuracy `LinearSVC` (`0,6494` → `0,6234`) dan `LogisticRegression` (`0,6364` → `0,6104`), sedangkan perubahan `C` (`0,5` vs `1,0` vs `2,0`) pada `fu` tidak mengubah Accuracy (`0,6234` untuk SVC, `0,6104` untuk LogReg).
- **F1 per kelas (`calibrated_svc_word_c1.0`):** `daftar` (`0,8421`, support `16`), `izin_batal` (`0,8571`, support `15`), `jadwal_ulang` (`0,5116`, support `16`), `tanya_jadwal` (`0,6667`, support `16`), `lainnya` (`0,0`, support `14`).

## Evaluasi 18 Contoh Out-of-Domain (`train.py:OOD_SAMPLES`)

| No | Teks Contoh OOD | Ditolak? | Alasan Gerbang |
| :---: | :--- | :---: | :--- |
| 1 | Halo mas, saya mau pesan nasi goreng spesial 2 porsi diantar ke rumah ya | Ya | `low_in_vocab_ratio` |
| 2 | Hari ini di Denpasar hujan deras atau cerah ya? | Ya | `low_in_vocab_ratio` |
| 3 | Mas tolong cek transfer rekening BCA saya tadi malam kok belum masuk ke saldo | Ya | `low_in_vocab_ratio` |
| 4 | Ada promo paket pulsa dan kuota internet Telkomsel yang murah bulan ini? | Ya | `low_in_vocab_ratio` |
| 5 | Paket belanja online Shopee saya kok masih tertahan di gudang kurir ya? | Ya | `low_in_vocab_ratio` |
| 6 | Permisi, alamat rumah sakit umum terdekat dari jalan Sudirman di mana ya? | Ya | `low_domain_similarity` |
| 7 | Kode OTP verifikasi akun saya belum masuk ke SMS dari tadi | Ya | `low_in_vocab_ratio` |
| 8 | Driver ojek online-nya sudah sampai depan gang atau masih di jalan? | Ya | `low_in_vocab_ratio` |
| 9 | Token listrik PLN 100 ribu saya gagal diinput ke meteran, muncul tulisan periksa | Ya | `low_in_vocab_ratio` |
| 10 | Wifi IndiHome di rumah lagi mati total, lampu LOS kedip merah terus | Ya | `low_in_vocab_ratio` |
| 11 | Apakah masih ada lowongan kerja bagian kasir atau admin toko di sini? | Ya | `low_in_vocab_ratio` |
| 12 | Tiket bioskop film malam ini jam 19.30 masih ada kursi kosong? | Ya | `low_in_vocab_ratio` |
| 13 | Kamar hotel untuk akhir minggu depan di Ubud tarif per malamnya berapa? | Ya | `low_in_vocab_ratio` |
| 14 | Bisa servis AC rumah yang tidak dingin dan bocor hari Minggu? | Ya | `low_confidence` |
| 15 | Obat batuk untuk anak umur 5 tahun yang aman diminum sebelum tidur apa ya? | **Tidak** | — *(lolos gerbang; temuan 1/18)* |
| 16 | Baju batik ukuran L yang kemarin saya lihat di etalase masih ready stok? | Ya | `low_in_vocab_ratio` |
| 17 | Pajak motor tahunan bisa dibayar lewat aplikasi Samsat online nggak? | Ya | `low_in_vocab_ratio` |
| 18 | Saya mau ajukan pengembalian dana pesanan kopi yang tumpah saat pengiriman | Ya | `low_in_vocab_ratio` |

## Prompt Ringkasan Jadwal (`app/ai_client.py`)

Prompt menggunakan `SYSTEM_INSTRUCTIONS` (instruksi ketat berbahasa Indonesia tanpa Markdown/emoji, melarang tebakan/saran, dan mewajibkan format jam titik) bersama `text_format=AISummaryStructured` (Structured Outputs). **Saat ini belum ada contoh *few-shot* di dalam `SYSTEM_INSTRUCTIONS`.**

## Dokumentasi API (`docs/openapi.json` & Swagger Lokal)

- **File statis:** Skema OpenAPI diekspor ke `docs/openapi.json` lewat `python scripts/export_openapi.py` dan dapat dibuka di Swagger Editor atau diimpor ke Postman.
- **Swagger UI lokal:** Nonaktif secara bawaan (`ENABLE_DOCS=false`) dan ditolak saat start bila `APP_ENV=production` (Issue #9). Untuk menguji secara lokal: set `APP_ENV=development` dan `ENABLE_DOCS=true`, lalu buka `http://127.0.0.1:8000/docs`.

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
