# Sunar Sanggita AI Service

Microservice Python (FastAPI) untuk mendukung otomasi penjadwalan dan komunikasi Sunar Sanggita Music melalui dua kapabilitas utama:

1. **Klasifikasi Intent Pesan WhatsApp + Deteksi Out-of-Domain (OOD)** — mengategorikan pesan masuk wali murid/calon siswa dan memetakannya ke aksi backend (`suggested_action`).
2. **Ringkasan Jadwal Harian Ramah Screen Reader** — menghasilkan ringkasan teks polos tanpa simbol Markdown agar nyaman dibaca oleh NVDA maupun TalkBack untuk pengajar penyandang disabilitas netra.

---

## Arsitektur Modular & Pembagian Tugas

Struktur direktori `ai-service/` sengaja dipisahkan agar pengembangan model ML dan integrasi LLM berjalan paralel tanpa konflik Git:

```text
ai-service/
├── app/
│   ├── __init__.py
│   ├── preprocessing.py      # Normalisasi teks WA Indonesia, format jam, & filter sapaan
│   ├── intent_classifier.py  # Wrapper IntentClassifierArtifact (pipeline + 3-sinyal OOD)
│   ├── schemas.py            # Skema request/response Pydantic v2
│   ├── ml_intent.py          # Service inferensi ML & pemetaan suggested_action (porsi Rifki)
│   ├── llm_summary.py        # Generator ringkasan jadwal ramah screen reader (porsi Rofiq)
│   └── main.py               # Entrypoint FastAPI (lifespan, CORS, 4 endpoint)
├── artifacts/
│   ├── intent_model.joblib   # Artefak terlatih calibrated_svc_word_c1.0
│   └── model_metrics.json    # Hasil evaluasi lengkap & metrik baseline pembanding
├── data/
│   └── intent_dataset.csv    # Dataset dari branch data-science (361 baris data)
├── tests/
│   └── test_api.py           # Automated tests endpoint dengan FastAPI TestClient
├── train.py                  # Skrip pelatihan, evaluasi, & pemilihan threshold OOD
├── requirements.txt
├── .env.example
└── Dockerfile
```

- **Modul ML Intent (`ml_intent.py`, `intent_classifier.py`, `preprocessing.py`)**: dikelola terpisah untuk klasifikasi pesan WhatsApp dan *routing* aksi backend.
- **Modul Ringkasan Jadwal (`llm_summary.py`)**: dikelola terpisah untuk integrasi LLM (`OPENAI_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`) dengan *fallback template* teks polos yang aktif secara default.

---

## Ringkasan Dataset (`data/intent_dataset.csv`)

Dataset berjumlah **361 baris data** (plus 1 header) dengan pemisahan *split* asli **tanpa pengacakan ulang** (*template-disjoint split*):
- **`train`**: 284 baris
- **`test`**: 77 baris
- **5 Kelas Intent**:

| Intent | Total | `train` | `test` | Catatan |
| --- | ---: | ---: | ---: | --- |
| `jadwal_ulang` | 80 | 64 | 16 | Permintaan pindah/geser/reschedule jadwal |
| `tanya_jadwal` | 80 | 64 | 16 | Pertanyaan jam, guru, studio, atau kepastian jadwal |
| `izin_batal` | 79 | 64 | 15 | Izin tidak hadir, sakit, cuti, atau pembatalan les |
| `daftar` | 79 | 63 | 16 | Pendaftaran murid baru, trial, atau lanjut paket |
| `lainnya` | 43 | 29 | 14 | **Imbalance**: jumlah `train` paling sedikit & topik bervariasi |

---

## Hasil Eksperimen & Pemilihan Model

Evaluasi membandingkan **Baseline Tahap 2** (sebelum pembersihan sapaan generik & tanpa sinyal OOD tambahan) dengan **Iterasi 2** (pembersihan sapaan/honorifik generik, normalisasi jam, dan *Triple-Gate OOD*):

| Eksperimen / Model | Accuracy | Macro F1 | Weighted F1 | Coverage In-Domain | Gated Acc | OOD Rejection (18 kalimat) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline Tahap 2 (`calibrated_linear_svc`, conf thr `0.54`) | 0.6364 | 0.5629 | 0.5740 | 0.8701 (67/77) | 0.6104 | 0.4444 (8/18) |
| **`calibrated_svc_word_c1.0`** *(terpilih)* | **0.6494** | **0.5755** | **0.5868** | **1.0000 (77/77)** | **0.6494** | **0.9444 (17/18)** |
| `logreg_word_c1.0` | 0.6364 | 0.5686 | 0.5799 | 0.8961 (69/77) | 0.6364 | 1.0000 (18/18) |
| `calibrated_svc_fu_c0.5` / `c1.0` (`FeatureUnion`) | 0.6234 | 0.5517 | 0.5627 | 0.9870 (76/77) | 0.6234 | 0.9444 (17/18) |
| `logreg_fu_c1.0` / `c2.0` (`FeatureUnion`) | 0.6104 | 0.5396 | 0.5504 | 1.0000 (77/77) | 0.6104 | 0.9444 (17/18) |
| `multinomial_nb_fu` (`FeatureUnion`) | 0.6104 | 0.5396 | 0.5504 | 1.0000 (77/77) | 0.6104 | 0.9444 (17/18) |
| `complement_nb_fu` (`FeatureUnion`) | 0.6104 | 0.5263 | 0.5366 | 1.0000 (77/77) | 0.6104 | 0.9444 (17/18) |

### Mengapa `calibrated_svc_word_c1.0` Dipilih & Mengapa `FeatureUnion char_wb` Tidak Dipilih?
- **`calibrated_svc_word_c1.0`** meraih **Accuracy (`0.6494`)** dan **Macro F1 (`0.5755`)** tertinggi sambil menjaga **100% coverage data `test` in-domain (77/77)** dan menolak **94.44% kalimat OOD (17/18)**.
- **`FeatureUnion` (Word + Char-wb 3–5 gram)** menurunkan Accuracy (`0.6104–0.6234`) dan Macro F1 (`0.5263–0.5517`) karena n-gram karakter pada dataset kecil (`284` baris `train`) cenderung *overfit* terhadap pola huruf spesifik template `train` yang tidak muncul di `test`.
- **`logreg_word_c1.0`** memang menolak `18/18` OOD dengan `min_in_vocab_ratio=0.65`, namun mengorbankan `8/77` data in-domain (coverage turun ke `89.61%`).

---

## Mekanisme Triple-Gate OOD & Catatan Error Analysis

### Mekanisme Triple-Gate (`IntentClassifierArtifact`)
Sebuah pesan diklasifikasikan sebagai `out_of_domain` (dengan `suggested_action = "route_to_admin"` dan `needs_manual_review = True`) apabila **teks bersih kosong** ATAU salah satu dari tiga gerbang berikut tidak terpenuhi:
1. **`confidence >= 0.35`**: probabilitas maksimum terkalibrasi dari `CalibratedClassifierCV(LinearSVC)`.
2. **`domain_similarity >= 0.20`**: rata-rata *top-3 cosine similarity* pada ruang Word TF-IDF terhadap korpus `train`.
3. **`in_vocab_ratio >= 0.45`**: proporsi token bermakna (setelah `clean_text`) yang dikenal kamus `train`.

### Kebijakan 3 Zona Keputusan (`INTENT_REVIEW_THRESHOLD=0.65`)
Di layer layanan (`app/ml_intent.py`), keputusan dibagi menjadi tiga zona agar aksi otomatis aman dijalankan:
1. **Zona Auto-Execute (`is_out_of_domain == False`, `intent != "lainnya"`, dan `confidence >= INTENT_REVIEW_THRESHOLD`)**: `needs_manual_review = False` dan `suggested_action` dipetakan langsung ke aksi spesifik (`update_attendance_absent`, `request_reschedule`, `reply_schedule_info`, `start_registration_flow`).
2. **Zona Human-in-the-Loop Review (`is_out_of_domain == False`, namun `confidence < INTENT_REVIEW_THRESHOLD` atau `intent == "lainnya"`)**: `intent` tetap ditampilkan sebagai saran untuk admin, `needs_manual_review = True`, dan `suggested_action = "route_to_admin"` disertai pesan agar admin memverifikasi terlebih dahulu sebelum aksi otomatis dieksekusi.
3. **Zona Out-of-Domain (`is_out_of_domain == True`)**: `intent = "out_of_domain"`, `needs_manual_review = True`, dan `suggested_action = "route_to_admin"`.

### Catatan v2: Masking Nama Murid di Preprocessing
Pada dataset sintetis saat ini, nama murid yang sering muncul di data latih (seperti `Fajar`, `Jaya`, `Rizky`, `Bima`, `Sekar`, dll.) ikut masuk ke fitur TF-IDF dan dapat menaikkan skor `in_vocab_ratio` maupun probabilitas pada pesan jebakan di luar topik (misalnya *"Kak, hari ini Fajar beli ketoprak ya"*). Untuk iterasi v2 setelah data latih diperkaya, disarankan menambahkan tahap *entity masking* nama murid menjadi token netral (mis. `<NAMA>`) di `app/preprocessing.py` sebelum vektorisasi sehingga model hanya belajar pola niat (*intent*), bukan menghafal nama individu.

### Catatan Jujur Error Analysis
- **Template-disjoint pada kelas `lainnya` (F1 = `0.0000`)**: Pada `intent_dataset.csv`, 14 baris `test` kelas `lainnya` (`lainnya-00` ucapan terima kasih dan `lainnya-01` pertanyaan transfer pembayaran) memiliki topik yang sama sekali tidak ada pada 29 baris `train` kelas `lainnya` (senar gitar, rekomendasi lagu, lomba, hari raya). Penambahan data latih untuk sub-topik tersebut di iterasi data berikutnya akan langsung memperbaiki recall `lainnya`.
- **Overlap kosakata `jadwal_ulang` vs `izin_batal` & `tanya_jadwal`**:
  - Kata `"reschedule"` pada `test` (`jadwal_ulang-01`) tidak pernah muncul di `train`, sedangkan alasan `"ujian sekolah"` di template yang sama juga muncul pada `izin_batal-03`.
  - Frasa `"jadwal pengganti"` pada `tanya_jadwal-08` (`test`) bertabrakan dengan `jadwal_ulang-08` (`train`).
- **Edge Case 1/18 OOD Lolos**: Kalimat `"Obat batuk untuk anak umur 5 tahun yang aman diminum sebelum tidur apa ya?"` lolos (`confidence=0.7724`, `domain_similarity=0.5339`, `in_vocab_ratio=0.5000`) karena frasa `"untuk anak umur 5 tahun"` beririsan langsung dengan template pendaftaran `daftar-02` (`"untuk anak umur 8 tahun"`).
- **Rekomendasi Dataset Berikutnya**: Menambahkan kelas eksplisit **`konfirmasi_hadir`** untuk menangani balasan positif terhadap pengingat WA H-1 (mis. *"Siap hadir besok"*, *"Oke jadi datang"*), karena saat ini 5 label yang ada baru mencakup ketidakhadiran (`izin_batal`) dan perubahan waktu (`jadwal_ulang`).

---

## Kontrak Endpoint & Contoh Request/Response

### 1. `GET /health`
Memeriksa kesiapan service dan status pemuatan artefak model.

### 2. `GET /model/metrics`
Mengembalikan isi lengkap `artifacts/model_metrics.json`.

### 3. `POST /predict/intent`

**Request:**
```json
{
  "text": "Pak, les Jaya hari Sabtu bisa dipindah ke jam 16.00?"
}
```

**Response (In-Domain):**
```json
{
  "text": "Pak, les Jaya hari Sabtu bisa dipindah ke jam 16.00?",
  "cleaned_text": "les jaya hari sabtu bisa dipindah ke jam 1600",
  "intent": "jadwal_ulang",
  "predicted_label_raw": "jadwal_ulang",
  "model_name": "calibrated_svc_word_c1.0",
  "confidence": 0.8105,
  "domain_similarity": 0.2833,
  "in_vocab_ratio": 1.0,
  "is_out_of_domain": false,
  "needs_manual_review": false,
  "suggested_action": "request_reschedule",
  "ood_reasons": [],
  "message": "Pesan terdeteksi sebagai permintaan penjadwalan ulang (reschedule).",
  "probabilities": {
    "daftar": 0.0081,
    "izin_batal": 0.0206,
    "jadwal_ulang": 0.8105,
    "lainnya": 0.0118,
    "tanya_jadwal": 0.1491
  }
}
```

**Pemetaan `suggested_action`:**
- `izin_batal` → `update_attendance_absent`
- `jadwal_ulang` → `request_reschedule`
- `tanya_jadwal` → `reply_schedule_info`
- `daftar` → `start_registration_flow`
- `lainnya` → `route_to_admin` (`needs_manual_review = true`)
- `out_of_domain` → `route_to_admin` (`needs_manual_review = true`)

### 4. `POST /ai/schedule-summary`

Field `source` pada respons mengikuti enum Prisma `SummarySource` (`TEMPLATE` / `OPENAI` / `GEMINI`) pada tabel `ringkasan_jadwal_ai`, dan `location_type` menerima `STUDIO`/`VISIT` (*case-insensitive*) beserta field opsional `visit_notes` untuk sesi kunjungan.

**Request:**
```json
{
  "teacher_name": "Pak Budi",
  "date": "2026-12-06",
  "schedules": [
    {
      "starts_at": "2026-12-06T09:00:00+08:00",
      "ends_at": "2026-12-06T10:00:00+08:00",
      "student_name": "Rizky",
      "instrument": "Piano",
      "location_type": "STUDIO",
      "studio_name": "Neon",
      "visit_notes": null
    }
  ]
}
```

**Response:**
```json
{
  "summary": "Halo Pak Budi. Ringkasan jadwal mengajar Anda pada tanggal 2026-12-06, terdapat 1 sesi. Sesi 1, pukul 09.00 sampai 10.00, les Piano bersama Rizky, di Studio Neon. Pastikan hadir tepat waktu sebelum sesi dimulai.",
  "source": "TEMPLATE",
  "total_sessions": 1,
  "screen_reader_friendly": true
}
```

### Catatan Integrasi ke Backend
- **Webhook WAHA (`backend/src/controllers/waha-webhook.controller.ts`) & Tabel `GuardianMessage` (`pesan_wali`)**: saat ini baru memproses `message.ack` (`ackName === "ERROR"`). Saat pesan masuk (`message` event) diaktifkan, backend meneruskan `GuardianMessage.body` (`isi_pesan`) ke `POST /predict/intent`, lalu dapat langsung memetakan hasil respons ke kolom tabel `pesan_wali` (`classification` ← `intent`, `model` ← `model_name`, `classifiedAt` ← waktu saat klasifikasi selesai) sebelum menjalankan `suggested_action` atau mengarahkan ke antrean tinjauan admin jika `needs_manual_review = true`.
- **Jadwal (`ScheduleSlot` & `ScheduleSummary`)**: backend memetakan objek relasi `ScheduleSlot` (`teacher.user.name`, `startsAt`, `endsAt`, `instrument.name`, `locationType`, `studio.name`, `visitAddress`, `visitNotes`) ke skema `ScheduleSummaryRequest`, lalu menyimpan hasil `summary` beserta `source` (`TEMPLATE` / `OPENAI` / `GEMINI`) langsung ke tabel `ringkasan_jadwal_ai`.

---

## Cara Menjalankan

### Secara Lokal (dari direktori `ai-service/`)

```powershell
# 1. (Opsional) Salin .env.example ke .env jika ingin override konfigurasi
Copy-Item .env.example .env

# 2. Latih ulang model & perbarui artefak (opsional, artefak sudah tersedia)
.\.venv\Scripts\python.exe train.py

# 3. Jalankan automated tests
.\.venv\Scripts\python.exe -m pytest -v

# 4. Jalankan server FastAPI di port 8000
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### Menggunakan Docker

```bash
docker build -t sunarsanggita-ai-service ./ai-service
docker run -p 8000:8000 sunarsanggita-ai-service
```
