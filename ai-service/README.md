# Sunar Sanggita AI Service

Layanan FastAPI untuk dua hal:

1. **Klasifikasi intent** pesan WhatsApp masuk dari wali murid (model ML buatan sendiri).
2. **Ringkasan jadwal harian** berbahasa Indonesia yang ringkas dan ramah _screen reader_ bagi pengajar Sunar Sanggita Music (OpenAI Responses API dengan _fallback_ template).

## Daftar Isi

- [Ringkasan Proyek](#ringkasan-proyek)
- [Permasalahan & Tujuan](#permasalahan--tujuan)
- [Struktur Proyek](#struktur-proyek)
- [Sumber Dataset, Library, dan API](#sumber-dataset-library-dan-api)
- [Preprocessing Teks](#preprocessing-teks-apppreprocessingpy)
- [Model Klasifikasi Intent](#model-klasifikasi-intent)
- [Evaluasi 18 Contoh Out-of-Domain](#evaluasi-18-contoh-out-of-domain)
- [Ringkasan Jadwal (Generatif)](#ringkasan-jadwal-generatif)
- [Cara Menjalankan](#cara-menjalankan)
- [Konfigurasi Environment](#konfigurasi-environment)
- [Kontrak API](#kontrak-api)
- [Contoh Request (curl)](#contoh-request-curl)
- [Kesesuaian dengan Backend](#kesesuaian-dengan-backend)
- [Dokumentasi API (OpenAPI)](#dokumentasi-api-openapi)
- [Keamanan](#keamanan)
- [Docker & Deploy](#docker--deploy)
- [Pengujian](#pengujian)
- [Keterbatasan & Status Integrasi](#keterbatasan--status-integrasi)

---

## Ringkasan Proyek

Tim membandingkan 9 konfigurasi model klasifikasi teks (Logistic Regression, Calibrated LinearSVC, Complement Naive Bayes, dan Multinomial Naive Bayes dengan variasi fitur `word`/FeatureUnion dan parameter `C`) untuk mengklasifikasikan 5 intent pesan WhatsApp wali murid (`daftar`, `izin_batal`, `jadwal_ulang`, `tanya_jadwal`, `lainnya`). Evaluasi dilakukan pada 77 data uji terpisah dari 284 data latih (total 361 baris, dipisah berdasarkan `template_id` tanpa tumpang tindih) serta 18 contoh pesan di luar domain.

Model terpilih `calibrated_svc_word_c1.0` mencapai Accuracy `0,6494`, Macro F1 `0,5755`, dan Weighted F1 `0,5868`. Dengan Triple-Gate OOD (`confidence >= 0,35`, `domain_similarity >= 0,20`, `in_vocab_ratio >= 0,45`), cakupan _in-domain_ mencapai `100%` (`77/77`) dan penolakan OOD mencapai `94,44%` (`17/18`).

Komponen generatif menggunakan OpenAI Responses API (Structured Outputs, tanpa PII, `store=false`) untuk ringkasan jadwal, dengan _fallback_ template deterministik.

Keterbatasan utama: dataset sintetis; kelas `lainnya` memiliki F1 `0,0` (dimitigasi dengan 3 zona keputusan yang meneruskan `confidence < 0,65`, kelas `lainnya`, atau OOD ke admin); dan layanan AI belum di-deploy online.

---

## Permasalahan & Tujuan

- **Pengguna sasaran _(perlu dikonfirmasi tim)_:** admin/pemilik tempat les musik Sunar Sanggita dan wali murid yang mengirim pesan lewat WhatsApp, serta pengajar untuk fitur ringkasan jadwal.
- **Kondisi sebelum solusi _(perlu dikonfirmasi tim)_:** admin membaca dan memilah pesan WhatsApp masuk secara manual, dan pengajar tunanetra membutuhkan ringkasan jadwal harian yang aman dibacakan _screen reader_.
- **Tujuan:** mengotomatiskan klasifikasi intent pesan WhatsApp (beserta deteksi _out-of-domain_) dan menyusun ringkasan jadwal harian berbahasa Indonesia dalam teks polos.
- **Input:**
  - `POST /predict/intent`: JSON `{"text": "<pesan WhatsApp>"}` (maks 1000 karakter).
  - `POST /ai/schedule-summary`: JSON jadwal non-PII (`tanggal` dan daftar `sesi`).
- **Output:**
  - `POST /predict/intent`: JSON berisi `intent`, `model_name`, `confidence`, `is_out_of_domain`, `needs_manual_review`, `suggested_action`, `ood_reasons`, `message`, dan `probabilities`.
  - `POST /ai/schedule-summary`: JSON berisi `tanggal`, `ringkasan` (teks polos tanpa Markdown/emoji, jam `15.00`), dan `sumber` (`"ai"` atau `"template"`).

---

## Struktur Proyek

```text
ai-service/
├── app/
│   ├── main.py               # create_app(): middleware, auth, mount router, ringkasan jadwal
│   ├── auth.py               # require_internal_key (X-Internal-Key, fail-closed)
│   ├── config.py             # Pengaturan dari environment
│   ├── schemas.py            # Skema request/response jadwal (extra="forbid")
│   ├── ai_client.py          # Klien OpenAI Responses API + SYSTEM_INSTRUCTIONS
│   ├── template_summary.py   # Ringkasan template deterministik (fallback)
│   ├── preprocessing.py      # Normalisasi teks WA Indonesia, jam, filter sapaan
│   ├── intent_classifier.py  # IntentClassifierArtifact (Triple-Gate OOD)
│   ├── intent_schemas.py     # Skema Pydantic v2 (IntentRequest, IntentResponse)
│   ├── ml_intent.py          # IntentService (3 zona keputusan & pemetaan aksi)
│   └── intent_router.py      # APIRouter: /predict/intent, /model/metrics, /intent/health
├── artifacts/
│   ├── intent_model.joblib   # Model terpilih calibrated_svc_word_c1.0
│   └── model_metrics.json    # Hasil evaluasi & perbandingan 9 konfigurasi
├── data/
│   └── intent_dataset.csv    # Dataset 361 baris (284 latih / 77 uji)
├── demo_ui/index.html        # Halaman demo aksesibel (opsional)
├── demo_server.py            # Server demo lokal dengan proxy sisi server
├── deploy/
│   └── docker-compose.snippet.yml  # Contoh service untuk pemilik compose
├── docs/openapi.json         # Skema OpenAPI statis
├── scripts/
│   ├── export_openapi.py     # Membuat docs/openapi.json
│   ├── check_key_match.sh    # Membandingkan kunci backend vs ai-service (SAMA/BEDA)
│   └── smoke_test.sh         # Uji akses via curl
├── tests/                    # Suite pytest
├── train.py                  # Skrip training & kalibrasi threshold OOD
├── Dockerfile
├── INTEGRATION.md            # Kontrak API untuk tim backend
├── requirements.txt
├── requirements-ml.txt       # Paket tambahan khusus ML
└── .env.example
```

`intent_router` sudah di-_mount_ di `create_app()` dengan `dependencies=[Depends(require_internal_key)]`, sehingga seluruh route-nya terlindungi `X-Internal-Key`. Model dimuat secara _lazy-loading singleton_ yang thread-safe (`preload_intent_service()` dapat dipanggil saat startup bila diinginkan).

---

## Sumber Dataset, Library, dan API

- **Dataset (`data/intent_dataset.csv`):** 361 baris sintetis (`sumber: sintetis`, dibuat dari skrip `data-science/scripts/make_intent_dataset.py`; detail asal-usul kalimat template _perlu dilengkapi tim DS_).
- **Library utama (`requirements.txt` & `requirements-ml.txt`):** `fastapi>=0.115.0,<1.0.0`, `uvicorn[standard]>=0.30.0,<1.0.0`, `pydantic>=2.9.0,<3.0.0`, `openai>=1.70.0,<3.0.0`, `httpx>=0.27.0,<1.0.0`, `scikit-learn==1.9.1`, `joblib==1.6.0`, `pandas>=3.1.2,<4.0.0`, `numpy>=2.5.5,<3.0.0`, `scipy>=1.18.1,<2.0.0`.
- **API proprietary:** OpenAI Responses API (`AsyncOpenAI.responses.parse`, `store=false`, `max_output_tokens=800`) hanya untuk ringkasan jadwal. API ini **tidak** menggantikan model klasifikasi ML, yang dilatih sendiri dengan scikit-learn.

---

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

---

## Model Klasifikasi Intent

### Keseimbangan kelas

- **Distribusi 5 kelas (total 361 baris):** `daftar` (`79`), `jadwal_ulang` (`80`), `izin_batal` (`79`), `tanya_jadwal` (`80`), `lainnya` (`43`).
- **Penanganan:** seluruh model di `train.py` (mis. `train.py:117,130,143`) menggunakan `class_weight="balanced"` (atau penyeimbang kelas sesuai estimator).
- **Split & pencegahan kebocoran:** 284 data latih dan 77 data uji dipisah berdasarkan `template_id` (`36` template latih, `10` template uji, `0` tumpang tindih).
- **Augmentasi data:** tidak ada augmentasi data sintetis tambahan di `train.py` (dataset langsung dibaca dari `data/intent_dataset.csv`).
- **Keterbatasan kelas `lainnya`:** jumlah data paling sedikit (`43` baris) dan F1 pada data uji `0,0`; dimitigasi dengan zona keputusan (`INTENT_REVIEW_THRESHOLD=0,65`) sehingga semua prediksi `lainnya` atau `confidence < 0,65` diteruskan ke admin (`needs_manual_review=True`).

### Perbandingan 9 konfigurasi (`artifacts/model_metrics.json`)

| Konfigurasi                                 |  Accuracy  |  Macro F1  | Weighted F1 | Lainnya F1 | Cakupan In-Domain | Penolakan OOD | Selection Score |
| :------------------------------------------ | :--------: | :--------: | :---------: | :--------: | :---------------: | :-----------: | :-------------: |
| **`calibrated_svc_word_c1.0`** _(terpilih)_ | **0,6494** | **0,5755** | **0,5868**  |    0,0     |    **1,0000**     |    0,9444     |   **0,7499**    |
| `logreg_word_c1.0`                          |   0,6364   |   0,5686   |   0,5799    |    0,0     |      0,8961       |  **1,0000**   |     0,7425      |
| `calibrated_svc_fu_c0.5`                    |   0,6234   |   0,5517   |   0,5627    |    0,0     |      0,9870       |    0,9444     |     0,7331      |
| `calibrated_svc_fu_c1.0`                    |   0,6234   |   0,5517   |   0,5627    |    0,0     |      0,9870       |    0,9444     |     0,7331      |
| `logreg_fu_c1.0`                            |   0,6104   |   0,5396   |   0,5504    |    0,0     |      1,0000       |    0,9444     |     0,7276      |
| `logreg_fu_c2.0`                            |   0,6104   |   0,5396   |   0,5504    |    0,0     |      1,0000       |    0,9444     |     0,7276      |
| `multinomial_nb_fu`                         |   0,6104   |   0,5396   |   0,5504    |    0,0     |      1,0000       |    0,9444     |     0,7276      |
| `logreg_fu_c0.5`                            |   0,6104   |   0,5396   |   0,5504    |    0,0     |      0,9740       |    0,9444     |     0,7237      |
| `complement_nb_fu`                          |   0,6104   |   0,5263   |   0,5366    |    0,0     |      1,0000       |    0,9444     |     0,7229      |

**Alasan pemilihan & pengaruh hyperparameter:** `calibrated_svc_word_c1.0` dipilih karena mencatat `Accuracy` (`0,6494`), `Macro F1` (`0,5755`), `Weighted F1` (`0,5868`), dan `selection_score` (`0,7499`) tertinggi dengan cakupan _in-domain_ `100%` (`77/77`). Penambahan fitur char n-gram (`fu`) menurunkan Accuracy `LinearSVC` (`0,6494` → `0,6234`) dan `LogisticRegression` (`0,6364` → `0,6104`), sedangkan perubahan `C` (`0,5` vs `1,0` vs `2,0`) pada `fu` tidak mengubah Accuracy (`0,6234` untuk SVC, `0,6104` untuk LogReg).

**F1 per kelas (`calibrated_svc_word_c1.0`):** `daftar` (`0,8421`, support `16`), `izin_batal` (`0,8571`, support `15`), `jadwal_ulang` (`0,5116`, support `16`), `tanya_jadwal` (`0,6667`, support `16`), `lainnya` (`0,0`, support `14`).

### Model terpilih

`calibrated_svc_word_c1.0` = `CalibratedClassifierCV(LinearSVC)` + Word TF-IDF `(1, 2)` + `clean_text`.

### Triple-Gate OOD (`IntentClassifierArtifact`)

Teks ditandai `out_of_domain` jika salah satu terpenuhi: teks bersih kosong, `confidence < 0,35`, `domain_similarity < 0,20`, atau `in_vocab_ratio < 0,45`.

### Kebijakan 3 zona keputusan (`INTENT_REVIEW_THRESHOLD=0,65`)

| Zona                  | Kondisi                                                                         | Hasil                                                                                                                                                               |
| :-------------------- | :------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Auto-Execute**      | `is_out_of_domain == False`, `intent != "lainnya"`, `confidence >= 0,65`        | `needs_manual_review = False`, `suggested_action` spesifik: `update_attendance_absent`, `request_reschedule`, `reply_schedule_info`, atau `start_registration_flow` |
| **Human-in-the-Loop** | `is_out_of_domain == False`, dan `confidence < 0,65` atau `intent == "lainnya"` | `intent` ditampilkan sebagai saran, `needs_manual_review = True`, `suggested_action = "route_to_admin"`                                                             |
| **Out-of-Domain**     | `is_out_of_domain == True`                                                      | `intent = "out_of_domain"`, `needs_manual_review = True`, `suggested_action = "route_to_admin"`                                                                     |

---

## Evaluasi 18 Contoh Out-of-Domain

Sumber: `train.py:OOD_SAMPLES`.

| No  | Teks Contoh OOD                                                                  | Ditolak?  | Alasan Gerbang                   |
| :-: | :------------------------------------------------------------------------------- | :-------: | :------------------------------- |
|  1  | Halo mas, saya mau pesan nasi goreng spesial 2 porsi diantar ke rumah ya         |    Ya     | `low_in_vocab_ratio`             |
|  2  | Hari ini di Denpasar hujan deras atau cerah ya?                                  |    Ya     | `low_in_vocab_ratio`             |
|  3  | Mas tolong cek transfer rekening BCA saya tadi malam kok belum masuk ke saldo    |    Ya     | `low_in_vocab_ratio`             |
|  4  | Ada promo paket pulsa dan kuota internet Telkomsel yang murah bulan ini?         |    Ya     | `low_in_vocab_ratio`             |
|  5  | Paket belanja online Shopee saya kok masih tertahan di gudang kurir ya?          |    Ya     | `low_in_vocab_ratio`             |
|  6  | Permisi, alamat rumah sakit umum terdekat dari jalan Sudirman di mana ya?        |    Ya     | `low_domain_similarity`          |
|  7  | Kode OTP verifikasi akun saya belum masuk ke SMS dari tadi                       |    Ya     | `low_in_vocab_ratio`             |
|  8  | Driver ojek online-nya sudah sampai depan gang atau masih di jalan?              |    Ya     | `low_in_vocab_ratio`             |
|  9  | Token listrik PLN 100 ribu saya gagal diinput ke meteran, muncul tulisan periksa |    Ya     | `low_in_vocab_ratio`             |
| 10  | Wifi IndiHome di rumah lagi mati total, lampu LOS kedip merah terus              |    Ya     | `low_in_vocab_ratio`             |
| 11  | Apakah masih ada lowongan kerja bagian kasir atau admin toko di sini?            |    Ya     | `low_in_vocab_ratio`             |
| 12  | Tiket bioskop film malam ini jam 19.30 masih ada kursi kosong?                   |    Ya     | `low_in_vocab_ratio`             |
| 13  | Kamar hotel untuk akhir minggu depan di Ubud tarif per malamnya berapa?          |    Ya     | `low_in_vocab_ratio`             |
| 14  | Bisa servis AC rumah yang tidak dingin dan bocor hari Minggu?                    |    Ya     | `low_confidence`                 |
| 15  | Obat batuk untuk anak umur 5 tahun yang aman diminum sebelum tidur apa ya?       | **Tidak** | Lolos gerbang (temuan 1 dari 18) |
| 16  | Baju batik ukuran L yang kemarin saya lihat di etalase masih ready stok?         |    Ya     | `low_in_vocab_ratio`             |
| 17  | Pajak motor tahunan bisa dibayar lewat aplikasi Samsat online nggak?             |    Ya     | `low_in_vocab_ratio`             |
| 18  | Saya mau ajukan pengembalian dana pesanan kopi yang tumpah saat pengiriman       |    Ya     | `low_in_vocab_ratio`             |

---

## Ringkasan Jadwal (Generatif)

Prompt menggunakan `SYSTEM_INSTRUCTIONS` (instruksi ketat berbahasa Indonesia tanpa Markdown/emoji, melarang tebakan/saran, dan mewajibkan format jam titik) bersama `text_format=AISummaryStructured` (Structured Outputs). **Saat ini belum ada contoh _few-shot_ di dalam `SYSTEM_INSTRUCTIONS`.**

### Data yang dikirim ke OpenAI

Ketika `OPENAI_API_KEY` dikonfigurasi dan `sesi` tidak kosong, layanan memanggil OpenAI Responses API dengan `store=false`, `timeout=10.0`, `max_retries=1`, dan Structured Outputs (`strict=true`). Data yang dikirim **hanya** JSON jadwal non-PII yang sudah terurut jam:

- `tanggal` (`YYYY-MM-DD`)
- Daftar `sesi` berisi: `id`, `jam` (format titik, misalnya `"09.00"`), `alat`, `ruang`, `jumlah_murid`, `tidak_hadir`, dan `menunggu_acc`.

Layanan **tidak** menerima dan **tidak** mengirim nama murid/pengajar, nomor telepon, alamat kunjungan, maupun data pribadi lainnya, serta **tidak** mencatat isi request, prompt, atau respons AI ke log.

### Fallback template

Jika `OPENAI_API_KEY` tidak diset, terjadi timeout/error, _refusal_, atau output model gagal lolos validasi (Markdown, emoji, ID/angka tidak cocok, atau instruksi/saran sisipan), respons otomatis jatuh ke mode `"template"` (`"sumber": "template"`).

---

## Cara Menjalankan

1. Masuk ke folder `ai-service/`, buat virtual environment, dan instal dependensi (utama + ML):

   ```powershell
   cd ai-service
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-ml.txt
   ```

2. Salin `.env.example` menjadi `.env` (jangan pernah commit `.env`):

   ```powershell
   Copy-Item .env.example .env
   ```

3. Isi variabel environment yang diperlukan (lihat [Konfigurasi Environment](#konfigurasi-environment)). Minimal `INTERNAL_API_KEY`.

4. Jalankan server lokal (memuat `.env`):

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --host 127.0.0.1 --port 8000
   ```

5. _(Opsional)_ Jalankan halaman demo UI aksesibel di terminal kedua (mengikat hanya ke `127.0.0.1:8001`):

   ```powershell
   .\.venv\Scripts\python.exe demo_server.py
   ```

   Lalu buka `http://127.0.0.1:8001/`. Server demo menyajikan `demo_ui/index.html` dan meneruskan permintaan ke `http://127.0.0.1:8000/ai/schedule-summary` dengan menyisipkan header `X-Internal-Key` dari `.env` di sisi server, tanpa mengirimkannya ke browser.

---

## Konfigurasi Environment

| Variabel                      | Default                         | Keterangan                                                                                                                                                |
| :---------------------------- | :------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INTERNAL_API_KEY`            | _(wajib)_                       | Kunci untuk header `X-Internal-Key`. Kosong menghasilkan 503. Di production minimal 32 karakter. Nilainya harus sama dengan `AI_SERVICE_TOKEN` di backend |
| `APP_ENV`                     | `development`                   | `production` mengaktifkan penjaga start (menolak kunci kosong/pendek dan `ENABLE_DOCS=true`)                                                              |
| `ENABLE_DOCS`                 | `false`                         | Mengaktifkan `/docs`, `/redoc`, `/openapi.json` (ditolak saat production)                                                                                 |
| `CORS_ALLOWED_ORIGINS`        | _(kosong)_                      | Daftar origin dipisah koma. Kosong = tanpa CORS. Berisi `*` ditolak saat start                                                                            |
| `MAX_BODY_BYTES`              | `65536`                         | Batas ukuran body. Terlampaui = 413                                                                                                                       |
| `RATE_LIMIT_PER_MINUTE`       | `30`                            | Batas laju `/ai/schedule-summary`. Terlampaui = 429 + `Retry-After`                                                                                       |
| `OPENAI_API_KEY`              | _(opsional)_                    | Jika kosong, ringkasan memakai template (`"sumber": "template"`)                                                                                          |
| `OPENAI_MODEL`                | lihat `.env.example`            | Model untuk ringkasan jadwal                                                                                                                              |
| `OPENAI_MAX_OUTPUT_TOKENS`    | `800`                           | Batas token output OpenAI                                                                                                                                 |
| `ALLOWED_INSTRUMENTS`         | lihat `.env.example`            | Daftar alat yang diizinkan (dipisah koma)                                                                                                                 |
| `ALLOWED_ROOMS`               | lihat `.env.example`            | Daftar ruang yang diizinkan (dipisah koma)                                                                                                                |
| `MODEL_PATH`                  | `artifacts/intent_model.joblib` | Lokasi model intent                                                                                                                                       |
| `METRICS_PATH`                | `artifacts/model_metrics.json`  | Lokasi metrik model                                                                                                                                       |
| `INTENT_CONFIDENCE_THRESHOLD` | `0.35` (dari artefak)           | Ambang gerbang confidence OOD                                                                                                                             |
| `INTENT_REVIEW_THRESHOLD`     | `0.65`                          | Ambang zona _human-in-the-loop_                                                                                                                           |

> Nilai kunci apa pun **tidak boleh** ditulis di kode, dokumentasi, atau repo.

---

## Kontrak API

### 1. Alur komunikasi

`backend` memanggil `ai-service` secara internal (server-to-server), lalu `backend` mengirim hasilnya ke `frontend`, dan `frontend` membacakannya menggunakan **Web Speech API** (`window.speechSynthesis`). `frontend` **tidak** memanggil `ai-service` secara langsung.

### 2. Endpoint & autentikasi

Semua endpoint AI menggunakan header `X-Internal-Key` (`INTERNAL_API_KEY`). Di jaringan Docker, layanan berjalan pada port `8000`, dan nama host mengikuti nama service di `docker-compose.yml` (pada snippet: `ai-service`, sehingga URL internal `http://ai-service:8000`).

> **Catatan keselarasan konfigurasi:** `INTERNAL_API_KEY` (ai-service) dan `AI_SERVICE_TOKEN` (backend) adalah dua nama untuk **satu nilai yang harus sama**. Hanya nama header yang berubah, dari `Authorization: Bearer` menjadi `X-Internal-Key`.

#### A. `POST /predict/intent`

- **Header:** `Content-Type: application/json`, `X-Internal-Key: <INTERNAL_API_KEY>`
- **Contoh request:**

  ```json
  {
    "text": "Halo kak, anak saya izin tidak bisa ikut les."
  }
  ```

- **Contoh response (`200 OK`)** (keluaran nyata dari service lokal; contoh ini jatuh di zona _human-in-the-loop_ karena `confidence` di bawah `0,65`):

  ```json
  {
    "text": "Halo kak, anak saya izin tidak bisa ikut les.",
    "cleaned_text": "anak saya izin tidak bisa ikut les",
    "intent": "daftar",
    "predicted_label_raw": "daftar",
    "model_name": "calibrated_svc_word_c1.0",
    "confidence": 0.6284,
    "domain_similarity": 0.2492,
    "in_vocab_ratio": 1.0,
    "is_out_of_domain": false,
    "needs_manual_review": true,
    "suggested_action": "route_to_admin",
    "ood_reasons": [],
    "message": "Keyakinan model masih berada di zona ragu, sehingga prediksi intent 'daftar' disarankan untuk verifikasi admin sebelum aksi otomatis dijalankan.",
    "probabilities": {
      "daftar": 0.6284,
      "izin_batal": 0.331,
      "jadwal_ulang": 0.0119,
      "lainnya": 0.0093,
      "tanya_jadwal": 0.0193
    }
  }
  ```

  Field utama yang dibaca backend: `intent` (label klasifikasi) dan `model_name` (nama model). Backend sebaiknya menghormati `needs_manual_review` dan `suggested_action`.

- **Fallback:** jika `is_out_of_domain` atau `needs_manual_review` bernilai `true`, pesan diarahkan ke tinjauan manual admin.

#### B. `POST /ai/schedule-summary`

- **Header:** `Content-Type: application/json`, `X-Internal-Key: <INTERNAL_API_KEY>`
- **Field request:**
  - `tanggal`: string `YYYY-MM-DD`
  - `sesi[]`: maksimal 30 item, masing-masing berisi:
    - `id`: string (`^[A-Za-z0-9_-]{1,64}$`, hanya huruf, angka, `-`, `_`, maks 64 karakter)
    - `jam`: string `HH:MM` (24 jam)
    - `alat`: harus ada di `ALLOWED_INSTRUMENTS`
    - `ruang`: harus ada di `ALLOWED_ROOMS`
    - `jumlah_murid`: integer (`0..1000`)
    - `tidak_hadir`: integer (`0..jumlah_murid`)
    - `menunggu_acc`: integer (`0..1000`)
  - **Larangan PII:** nama murid, alamat, dan nomor telepon **tidak boleh** dikirim; field tambahan ditolak dengan `422`.
  - **Menambah `alat` / `ruang`:** atur environment `ALLOWED_INSTRUMENTS` dan `ALLOWED_ROOMS` (dipisahkan koma, misalnya `ALLOWED_INSTRUMENTS=Drum,Gitar,Keyboard,Piano,Vocal,Biola`).
- **Contoh request:**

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

- **Contoh response (`200 OK`):**

  ```json
  {
    "tanggal": "2026-12-06",
    "ringkasan": "Jadwal tanggal 6 Desember 2026 memiliki 1 sesi. Pukul 15.00, Piano di Neon, 4 murid, 1 tidak hadir, 0 menunggu persetujuan.",
    "sumber": "template"
  }
  ```

  - `ringkasan`: teks polos berbahasa Indonesia siap dibacakan (tanpa Markdown/emoji, format jam `"15.00"`).
  - `sumber`: `"ai"` atau `"template"`; keduanya aman dibacakan dengan cara yang sama.

#### C. Endpoint lain

| Endpoint             | Auth  | Keterangan                             |
| :------------------- | :---: | :------------------------------------- |
| `GET /health`        | Tidak | Hanya mengembalikan `{"status": "ok"}` |
| `GET /intent/health` |  Ya   | Status modul intent                    |
| `GET /model/metrics` |  Ya   | Metrik evaluasi model                  |

### 3. Kode status HTTP

| Kode  | Arti                 | Keterangan                                                                                            |
| :---- | :------------------- | :---------------------------------------------------------------------------------------------------- |
| `200` | OK                   | Permintaan berhasil diproses                                                                          |
| `401` | Unauthorized         | Header `X-Internal-Key` tidak ada atau tidak cocok                                                    |
| `413` | Payload Too Large    | Ukuran body melebihi `MAX_BODY_BYTES`                                                                 |
| `422` | Unprocessable Entity | Payload tidak valid, mis. `{"detail": "Invalid request payload"}` (isi input tidak ditampilkan ulang) |
| `429` | Too Many Requests    | Batas laju `/ai/schedule-summary` terlampaui (ada header `Retry-After`)                               |
| `503` | Service Unavailable  | `INTERNAL_API_KEY` belum diatur (atau model intent belum siap)                                        |

---

## Contoh Request (curl)

Health check:

```bash
curl -s http://127.0.0.1:8000/health
```

Klasifikasi intent (ganti `<INTERNAL_API_KEY>` dengan nilai dari environment Anda):

```bash
curl -s -X POST http://127.0.0.1:8000/predict/intent \
  -H "Content-Type: application/json" \
  -H "X-Internal-Key: <INTERNAL_API_KEY>" \
  -d '{"text": "Halo kak, anak saya izin tidak bisa ikut les."}'
```

Ringkasan jadwal harian:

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

> Di PowerShell, pakai `curl.exe` (bukan `curl`) dan kirim body JSON lewat file (`--data-binary "@body.json"`) agar tanda kutip tidak rusak.

---

## Kesesuaian dengan Backend

Backend (`backend/src/services/ai.service.ts`) memanggil `POST ${AI_SERVICE_BASE_URL}/predict/intent` dengan payload `{"text": "..."}`, lalu membaca:

- `classification` ← `payload.intent`
- `model` ← `payload.model_name`

Keduanya tersedia langsung pada respons. **Catatan:** backend masih perlu diselaraskan dari header `Authorization: Bearer ${AI_SERVICE_TOKEN}` ke `X-Internal-Key` dengan nilai token yang sama; selama itu belum dilakukan, panggilan akan ditolak `401`.

---

## Dokumentasi API (OpenAPI)

- **File statis:** skema OpenAPI diekspor ke `docs/openapi.json` lewat `python scripts/export_openapi.py` dan dapat dibuka di Swagger Editor atau diimpor ke Postman.
- **Swagger UI lokal:** nonaktif secara bawaan (`ENABLE_DOCS=false`) dan ditolak saat start bila `APP_ENV=production` (Issue #9). Untuk menguji secara lokal: set `APP_ENV=development` dan `ENABLE_DOCS=true`, lalu buka `http://127.0.0.1:8000/docs`.

---

## Keamanan

- Semua endpoint membutuhkan header `X-Internal-Key` kecuali `GET /health`. Kunci dibandingkan dengan `hmac.compare_digest`; kunci kosong menghasilkan `503` (fail-closed), kunci salah/hilang `401` dengan pesan generik.
- `/docs`, `/redoc`, dan `/openapi.json` dimatikan secara bawaan (`ENABLE_DOCS=false`) dan ditolak saat start bila `APP_ENV=production`.
- CORS mati secara bawaan. Jika `CORS_ALLOWED_ORIGINS` diisi, hanya origin tersebut yang diizinkan (GET/POST, tanpa credentials); nilai `*` ditolak saat start.
- Batas ukuran body (`MAX_BODY_BYTES`) dan rate limit (`RATE_LIMIT_PER_MINUTE`) mencegah penyalahgunaan dan kuota LLM terkuras.
- Respons `422` tidak menampilkan ulang isi input; field pribadi (nama, alamat, telepon) ditolak.
- Pada `APP_ENV=production`, aplikasi menolak start bila `INTERNAL_API_KEY` kosong atau kurang dari 32 karakter.
- Di `docker-compose.yml`, `ai-service` **wajib** memakai `expose` (bukan `ports`) agar hanya dapat diakses di jaringan internal Docker; jika harus dipublikasikan secara lokal, gunakan `127.0.0.1:8000:8000`. Di VPS/produksi, port `8000` tidak boleh terbuka ke internet.
- Jangan menaruh kunci (`INTERNAL_API_KEY`, `AI_SERVICE_TOKEN`, `OPENAI_API_KEY`) di variabel `VITE_*` maupun di kode/GitHub.
- Frontend tidak memanggil ai-service secara langsung. Hanya backend yang memanggil, lewat jaringan internal dengan `X-Internal-Key`. Hasil ringkasan diambil frontend dari endpoint backend dan dibacakan dengan Web Speech API.

---

## Docker & Deploy

- `Dockerfile`: pengguna non-root, _healthcheck_ ke `/health`, satu worker uvicorn (agar rate limit di memori akurat), `artifacts/` ikut image dan `.env` tidak ikut. _(Belum teruji dengan `docker build`.)_
- `deploy/docker-compose.snippet.yml`: contoh service `ai-service` dengan `expose: ["8000"]` (tanpa `ports`) untuk disalin pemilik `docker-compose.yml`, serta pengaturan backend `AI_SERVICE_BASE_URL=http://ai-service:8000` dan `AI_SERVICE_TOKEN=${INTERNAL_API_KEY}` agar kedua nilai berasal dari satu variabel.
- `scripts/check_key_match.sh`: membandingkan kunci di container backend dan ai-service dan hanya mencetak `SAMA` atau `BEDA`.
- `scripts/smoke_test.sh`: uji akses via curl (tanpa/salah kunci `401`, kunci benar `200`, `/docs` `404`, port `8000` tidak terjangkau dari luar).
- Rate limit bersifat per proses; di Docker semua trafik berasal dari backend sehingga batas ini praktis global.

---

## Pengujian

Dari direktori `ai-service/`:

```powershell
.\.venv\Scripts\python.exe -m pytest -v
```

Cakupan utama: autentikasi tiap route (termasuk header non-ASCII dan kunci tidak diatur), `/health` publik, `/docs` mati, CORS, batas body, rate limit, penolakan PII, fallback OpenAI, penjaga start production, modul intent (in-domain, OOD, input tidak valid), dan kecocokan field respons dengan yang dibaca backend. Pengujian OpenAI menggunakan _mock_, sehingga panggilan ke API OpenAI asli belum diuji otomatis.

---

## Keterbatasan & Status Integrasi

**Keterbatasan model dan data**

- Dataset sintetis; performa pada percakapan wali murid nyata belum dapat disimpulkan.
- Kelas `lainnya` memiliki F1 `0,0` (data hanya `43` baris); dimitigasi dengan kebijakan 3 zona keputusan.
- Dari 18 contoh OOD, 1 lolos gerbang (nomor 15).
- Dataset di `ai-service/data/intent_dataset.csv` berisi 361 baris, sedangkan `data-science/data/intent/intent_dataset.csv` berisi 697 baris; perlu keputusan tim Data Science mengenai versi final.
- Validasi daftar tertutup: `alat` dan `ruang` harus cocok dengan `ALLOWED_INSTRUMENTS` dan `ALLOWED_ROOMS` (maksimal 30 sesi per request).
- Cache hasil AI disimpan di memori proses (maks 256 entri, kunci hash SHA-256 input, model, dan versi prompt) dan hilang saat layanan restart.

**Status integrasi (belum selesai)**

- Backend masih mengirim `Authorization: Bearer`; perlu diganti ke `X-Internal-Key`.
- `ai-service` belum dimasukkan ke `docker-compose.yml`; `docker build` dan skrip smoke test belum dijalankan.
- Tes _end-to-end_ WhatsApp (WAHA) → backend → `ai-service` belum dilakukan.
- Backend belum memakai `suggested_action` untuk mengarahkan alur otomatis dan belum ada balasan otomatis ke wali murid.
- Layanan AI belum di-deploy online.
