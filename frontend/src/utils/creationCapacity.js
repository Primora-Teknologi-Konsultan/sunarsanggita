import { recurringDates } from '@/services/recurringSchedules'
import { scheduleCreationIntervals, scheduleCreationRules } from '@/services/scheduleCreation'

// Conservative create-form policy only; planned class size is not a reservation.
export function creationCapacityContext(form, studio, storedDurationMinutes) {
  if (form.scheduleType === 'recurring' && !recurringDates(form).length) return ''
  if (form.locationType !== 'STUDIO' || !studio?.isActive || studio.id !== form.studioId || !scheduleCreationIntervals(form, storedDurationMinutes).length) return ''
  return JSON.stringify({ date: form.date, startTime: form.startTime, durationMinutes: form.durationMinutes, studioId: studio.id, maxCapacity: studio.maxCapacity, dates: form.scheduleType === 'recurring' ? recurringDates(form) : [form.date] })
}
export function summarizeCreationCapacity(rows, maxCapacity) {
  if (!Number.isSafeInteger(maxCapacity) || maxCapacity < 1 || !rows.length || rows.some((row) => !row.studio || row.studio.capacity !== maxCapacity)) throw new Error('Informasi kapasitas Studio berubah atau belum lengkap. Muat ulang pilihan dan coba lagi.')
  return {
    capacity: maxCapacity,
    used: Math.max(...rows.map((row) => row.studio.used)),
    remaining: Math.max(0, Math.min(...rows.map((row) => Math.min(row.studio.remaining, maxCapacity - row.studio.used, row.studio.isFull ? 0 : maxCapacity)))),
  }
}
export function capacityChoiceOptions(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1) return []
  return [...Array.from({ length: Math.min(limit, 50) }, (_, index) => ({ value: String(index + 1), label: `${index + 1} siswa` })), ...(limit > 50 ? [{ value: 'custom', label: 'Jumlah lainnya…' }] : [])]
}
export function allowedCreationCapacity(value, limit = scheduleCreationRules.maxStoredCapacity) {
  const count = Number(value)
  return String(value).trim() !== '' && Number.isSafeInteger(count) && count >= 1 && count <= limit && count <= scheduleCreationRules.maxStoredCapacity
}
// Presentation only: preserve error/uncertain flags and every validation rule.
export const scheduleFormMessage = (message = '') => message
  .replace(/^Ditemukan (\d+) seri dengan siswa, pengajar, instrumen dan jam yang sesuai, serta (\d+) sesi pengajar pada periode tersebut\. Kecocokan ini belum membuktikan hasil penyimpanan\. Periksa tanggal dan seluruh pertemuan di daftar\. Penyimpanan ulang tetap dikunci untuk mencegah duplikasi\.$/, 'Ditemukan $1 jadwal berulang dan $2 sesi yang perlu diperiksa. Hasil penyimpanan belum pasti. Periksa seluruh tanggal pertemuan. Jangan simpan ulang agar jadwal tidak tercatat dua kali.')
  .replace(/Respons pendaftaran belum sesuai kontrak\./g, 'Pendaftaran belum dapat dipastikan.')
  .replace(/Belum ada POST pendaftaran yang dikirim\./g, 'Pendaftaran belum dikirim.')
  .replace(/tidak ada POST ulang otomatis/g, 'pendaftaran tidak diulang otomatis')
  .replace(/sebelum melakukan POST ulang/g, 'sebelum mencoba lagi')
  .replace(/melalui GET/g, 'melalui pemeriksaan terbaru')
  .replace(/backend lokal/gi, 'layanan aplikasi')
  .replace(/pembuatan seri/gi, 'pembuatan jadwal berulang').replace(/admin teknis/gi, 'pengelola aplikasi')
  .replace(/katalog siswa/gi, 'pilihan siswa')
  .replace(/\bPOST\b/g, 'penyimpanan').replace(/\bGET\b/g, 'pemeriksaan')
  .replace(/\bAPI\b/g, 'layanan').replace(/\bUUID\b/gi, 'identitas')
  .replace(/\bserver\b/gi, 'sistem').replace(/\benrollment\b/gi, 'pendaftaran')
  .replace(/\bslot\b/gi, 'sesi').replace(/\bresponse?\b/gi, 'hasil')
