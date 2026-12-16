# Panduan Integrasi `ai-service`

Dokumen ini menjelaskan alur integrasi antara `backend`, `ai-service`, dan `frontend` untuk fitur klasifikasi intent WhatsApp dan ringkasan jadwal pengajar.

---

## 1. Diagram Alur Komunikasi

```text
+-----------+        POST /ai/schedule-summary        +--------------+
|  Backend  |  ------------------------------------>  |  ai-service  |
| (Node/TS) |     Header: X-Internal-Key              |  (FastAPI)   |
|           |  <------------------------------------  |              |
+-----------+        200 OK { tanggal, ringkasan,     +--------------+
      |                       sumber }
      |  Endpoint backend (perlu konfirmasi)
      v
+-----------+        window.speechSynthesis (id-ID)   +--------------+
| Frontend  |  ------------------------------------>  | Web Speech   |
|  (React)  |        Dipicu tombol oleh pengguna      |     API      |
+-----------+                                         +--------------+
```

> `frontend` **tidak** memanggil `ai-service` secara langsung. Semua komunikasi ke `ai-service` dilakukan oleh `backend` melalui jaringan internal.

---

## 2. Contoh Pemanggilan dari Backend (TypeScript / Node.js)

### Pemetaan Model Jadwal Backend (`prisma/schema.prisma`)
Berdasarkan `ScheduleSlot` dan `Enrollment` di `backend/prisma/schema.prisma`:

| Field Request `ai-service` | Sumber di Backend (`ScheduleSlot`) | Catatan |
| :--- | :--- | :--- |
| `id` | `slot.id` | Gunakan UUID/ID sesi (`^[A-Za-z0-9_-]{1,64}$`). |
| `jam` | `slot.startsAt` | Format `HH:MM` (zona waktu lokal/WIB). |
| `alat` | `slot.instrument.name` | Harus ada di `ALLOWED_INSTRUMENTS`. |
| `ruang` | `slot.locationType === "VISIT" ? "Visit" : slot.studio.name` | **Jangan** kirim `visitAddress` (PII). |
| `jumlah_murid` | `slot.enrollments.length` | Total pendaftaran pada slot. |
| `tidak_hadir` | Hitung `enrollment.attendanceStatus === "TIDAK_HADIR"` | *Perlu konfirmasi* jika ada status lain (mis. `IZIN`). |
| `menunggu_acc` | Hitung `enrollment.confirmationStatus === "MENUNGGU"` | *Perlu konfirmasi* untuk filter status aktif. |

### Potongan Kode Dokumentasi (TypeScript)

```ts
type SummaryResponse = {
  tanggal: string;
  ringkasan: string;
  sumber: "ai" | "template";
};

export async function fetchScheduleSummary(
  tanggal: string,
  sesi: Array<Record<string, unknown>>,
  fallbackText: string
): Promise<SummaryResponse> {
  const baseUrl = process.env.AI_SERVICE_BASE_URL; // mis. http://ai-service:8000
  const apiKey = process.env.AI_SERVICE_TOKEN;     // sama dengan INTERNAL_API_KEY (perlu konfirmasi)

  if (!baseUrl || !apiKey) {
    return { tanggal, ringkasan: fallbackText, sumber: "template" };
  }

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/ai/schedule-summary`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Key": apiKey,
      },
      body: JSON.stringify({ tanggal, sesi }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      return { tanggal, ringkasan: fallbackText, sumber: "template" };
    }

    return (await response.json()) as SummaryResponse;
  } catch {
    return { tanggal, ringkasan: fallbackText, sumber: "template" };
  }
}
```

---

## 3. Contoh Frontend & Web Speech API (JavaScript)

`frontend` mengambil teks `ringkasan` dari endpoint `backend` *(nama endpoint perlu konfirmasi)*, menampilkannya di area `aria-live`, dan membacakannya dengan `window.speechSynthesis` saat tombol ditekan.

> **Catatan Aksesibilitas:** Pembacaan otomatis bersamaan dengan *screen reader* (seperti **NVDA** atau **TalkBack**) dapat saling tumpang tindih. Sebaiknya pembacaan **selalu dipicu oleh tombol** oleh pengguna. Lihat `demo_ui/index.html` sebagai contoh yang sudah berjalan.

```javascript
async function handleReadSummary(summaryEndpoint, liveRegionEl) {
  const res = await fetch(summaryEndpoint); // endpoint backend (perlu konfirmasi)
  const data = await res.json();
  const text = data.ringkasan || "Ringkasan belum tersedia.";

  liveRegionEl.textContent = text;

  if (!("speechSynthesis" in window)) {
    return; // Browser tidak mendukung Web Speech API
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "id-ID";
  window.speechSynthesis.speak(utterance);
}
```

---

## 4. Cara Uji Manual

### PowerShell
```powershell
$InternalKey = Read-Host "Masukkan INTERNAL_API_KEY" -AsSecureString
$PlainKey = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
  [Runtime.InteropServices.Marshal]::SecureStringToBSTR($InternalKey)
)

$Body = @{
  tanggal = "2026-12-06"
  sesi = @(
    @{
      id = "S-01"
      jam = "15:00"
      alat = "Piano"
      ruang = "Neon"
      jumlah_murid = 4
      tidak_hadir = 1
      menunggu_acc = 0
    }
  )
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Method Post `
  -Uri "http://127.0.0.1:8000/ai/schedule-summary" `
  -Headers @{ "X-Internal-Key" = $PlainKey } `
  -ContentType "application/json" `
  -Body $Body
```

### `curl` (Bash)
```bash
read -rsp "Masukkan INTERNAL_API_KEY: " INTERNAL_KEY
echo
curl -s -X POST http://127.0.0.1:8000/ai/schedule-summary \
  -H "Content-Type: application/json" \
  -H "X-Internal-Key: ${INTERNAL_KEY}" \
  -d '{"tanggal":"2026-12-06","sesi":[{"id":"S-01","jam":"15:00","alat":"Piano","ruang":"Neon","jumlah_murid":4,"tidak_hadir":1,"menunggu_acc":0}]}'
```

---

## 5. Tabel Kode Status & Tindakan yang Disarankan

| Kode | Arti | Tindakan yang Disarankan |
| :--- | :--- | :--- |
| `200` | OK | Gunakan `ringkasan` atau `intent` dari respons. |
| `401` | Unauthorized | Periksa kesesuaian `X-Internal-Key` di backend dengan `INTERNAL_API_KEY` di `ai-service`. |
| `413` | Payload Too Large | Kurangi jumlah sesi atau ukuran payload (maks `MAX_BODY_BYTES`). |
| `422` | Unprocessable Entity | Periksa skema JSON, pastikan tidak ada PII (`nama`, `alamat`), dan cek `ALLOWED_INSTRUMENTS`/`ALLOWED_ROOMS`. |
| `429` | Too Many Requests | Terapkan *backoff* atau gunakan ringkasan cadangan lokal di backend. |
| `503` | Service Unavailable | Pastikan `INTERNAL_API_KEY` sudah diisi di `ai-service` (atau model ML sudah termuat). |

---

## 6. Daftar Periksa Integrasi

### Pemilik Backend
- [ ] Pastikan `AI_SERVICE_BASE_URL` mengarah ke host internal Docker `ai-service` (port `8000`).
- [ ] Samakan nilai `AI_SERVICE_TOKEN` *(nama env perlu konfirmasi)* dengan `INTERNAL_API_KEY` dan kirim via header `X-Internal-Key`.
- [ ] Tambahkan endpoint backend untuk meneruskan `ringkasan` jadwal ke frontend tanpa mengirim data pribadi ke `ai-service`.

### Pemilik Frontend
- [ ] Panggil endpoint backend *(perlu konfirmasi)*, bukan `ai-service` langsung.
- [ ] Tampilkan `ringkasan` di elemen `aria-live` dan picu `window.speechSynthesis` (`id-ID`) lewat tombol.

### Pemilik Compose / DevOps
- [ ] Salin konfigurasi dari `ai-service/deploy/docker-compose.snippet.yml` ke `docker-compose.yml`.
- [ ] Gunakan `expose: ["8000"]` (tanpa `ports` publik) dan set `INTERNAL_API_KEY` serta `APP_ENV=production`.
