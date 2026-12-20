# Modul ML Intent Classification (`ai-service/`)

Dokumentasi ini khusus untuk modul klasifikasi *intent* pesan WhatsApp masuk, yang disusun terpisah sebagai `APIRouter` (`app/intent_router.py`) agar menyatu bersih dengan service LLM Schedule Summary (`app/main.py`) tanpa konflik file.

---

## Struktur File Khusus ML Intent

```text
ai-service/
├── app/
│   ├── preprocessing.py      # Normalisasi teks WA Indonesia, jam, & filter sapaan
│   ├── intent_classifier.py  # Wrapper IntentClassifierArtifact (Triple-Gate OOD)
│   ├── intent_schemas.py     # Skema Pydantic v2 (IntentRequest, IntentResponse)
│   ├── ml_intent.py          # IntentService (3-zona keputusan & pemetaan aksi)
│   └── intent_router.py      # FastAPI APIRouter (/predict/intent, /model/metrics, /intent/health)
├── artifacts/
│   ├── intent_model.joblib   # Model terpilih calibrated_svc_word_c1.0
│   └── model_metrics.json    # Hasil evaluasi & perbandingan baseline
├── data/
│   └── intent_dataset.csv    # Dataset 361 baris (284 train / 77 test)
├── tests/
│   └── test_intent_router.py # Suite pytest khusus router & modul ML Intent
├── train.py                  # Skrip training & kalibrasi threshold OOD
├── requirements-ml.txt       # Paket tambahan khusus ML (scikit-learn, joblib, pandas, dll.)
└── .env.ml.example           # Env tambahan untuk modul ML Intent
```

---

## Cara Memasang di `app/main.py`

Cukup tambahkan dua baris berikut pada `create_app()` di `ai-service/app/main.py`:

```python
from app.intent_router import intent_router

app.include_router(intent_router)
```

`intent_router` menggunakan *lazy-loading singleton* yang thread-safe (`preload_intent_service()`), sehingga langsung memuat `artifacts/intent_model.joblib` saat request pertama tanpa mewajibkan perubahan `lifespan` (atau `preload_intent_service()` bisa dipanggil saat startup bila diinginkan).

---

## Instalasi Dependensi & Konfigurasi

1. Instal dependensi utama dan dependensi ML dari direktori `ai-service/`:

   ```powershell
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-ml.txt
   ```

2. Tambahkan isi `.env.ml.example` ke `.env` Anda bila perlu *override*:
   - `MODEL_PATH` (default `artifacts/intent_model.joblib`)
   - `METRICS_PATH` (default `artifacts/model_metrics.json`)
   - `INTENT_CONFIDENCE_THRESHOLD` (opsional, default `0.35` dari artefak model)
   - `INTENT_REVIEW_THRESHOLD` (default `0.65`)
   - `INTERNAL_API_KEY` (wajib diisi untuk header `X-Internal-Key`; harus sama dengan nilai `AI_SERVICE_TOKEN` di `backend/src/services/ai.service.ts`)

---

## Ringkasan Model & Kebijakan 3 Zona Keputusan

- **Model terpilih**: `calibrated_svc_word_c1.0` (`CalibratedClassifierCV(LinearSVC)` + Word TF-IDF `(1, 2)` + `clean_text`).
  - Accuracy `test` (`77` baris): `0.6494`, Macro F1: `0.5755`, Weighted F1: `0.5868`.
  - Coverage In-Domain: `100%` (`77/77`), OOD Rejection Rate: `94.44%` (`17/18`).
- **Triple-Gate OOD (`IntentClassifierArtifact`)**: ditandai `out_of_domain` jika teks bersih kosong, `confidence < 0.35`, `domain_similarity < 0.20`, atau `in_vocab_ratio < 0.45`.
- **3 Zona Keputusan (`INTENT_REVIEW_THRESHOLD=0.65`)**:
  1. **Auto-Execute** (`is_out_of_domain == False`, `intent != "lainnya"`, `confidence >= 0.65`): `needs_manual_review = False`, `suggested_action` spesifik (`update_attendance_absent`, `request_reschedule`, `reply_schedule_info`, `start_registration_flow`).
  2. **Human-in-the-Loop Review** (`is_out_of_domain == False`, `confidence < 0.65` atau `intent == "lainnya"`): `intent` ditampilkan sebagai saran, `needs_manual_review = True`, `suggested_action = "route_to_admin"`.
  3. **Out-of-Domain** (`is_out_of_domain == True`): `intent = "out_of_domain"`, `needs_manual_review = True`, `suggested_action = "route_to_admin"`.

---

## Kesesuaian dengan Backend (`backend/src/services/ai.service.ts`)

Backend pada `origin/main` sudah memanggil `POST ${AI_SERVICE_BASE_URL}/predict/intent` dengan payload `{"text": "..."}` (catatan: backend masih perlu diselaraskan dari header `Authorization: Bearer ${AI_SERVICE_TOKEN}` ke `X-Internal-Key: ${INTERNAL_API_KEY}`), lalu membaca:
- `classification` ← `payload.intent`
- `model` ← `payload.model_name`

Keduanya sudah tersedia langsung pada `IntentResponse`.

---

## Cara Menjalankan Pengujian ML Intent

Dari direktori `ai-service/`:

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_intent_router.py -v
```
