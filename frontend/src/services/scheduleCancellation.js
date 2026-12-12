import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { getSchedule, getScheduleHistory, scheduleFromApi } from '@/services/schedules'
import { scheduleEditVersion } from '@/services/scheduleEditing'
import { scheduleFormMessage } from '@/utils/creationCapacity'

const locks = new Map()
export const sessionCancellationLock = id => locks.get(id)
export const canCancelSession = slot => ['DIBUKA', 'DITUTUP'].includes(slot?.status)
const unchangedFields = ['scheduleId', 'seriesId', 'teacherId', 'instrumentId', 'studioId', 'locationType', 'visitAddress', 'locationNotes', 'classCapacity']
function cancellationResponseMatches(original, saved) {
  return saved.status === 'DIBATALKAN' && unchangedFields.every(key => saved[key] === original[key]) && ['startsAt', 'endsAt'].every(key => Date.parse(saved[key]) === Date.parse(original[key]))
}
export function cancellationError(error, sent = false) {
  const status = error.response?.status
  if (sent && (!status || status >= 500)) return { uncertain: true, error: 'Hasil pembatalan belum dapat dipastikan. Jangan batalkan ulang. Periksa status sesi dan riwayatnya.' }
  return { error: scheduleFormMessage(status === 401 ? 'Sesi Anda telah berakhir. Silakan masuk kembali.' : status === 403 ? 'Anda tidak memiliki izin untuk membatalkan sesi.' : status === 429 ? 'Terlalu banyak permintaan. Tunggu beberapa saat.' : [400, 404, 409].includes(status) ? error.response?.data?.message || 'Pembatalan ditolak. Muat ulang Detail dan periksa sesi.' : error.request || error.code ? 'Data belum dapat diperiksa. Periksa koneksi Anda.' : error.message || 'Pembatalan belum berhasil disimpan.') }
}
export async function cancelSharedSession(original, reason) {
  const id = original?.scheduleId
  if (locks.has(id)) return { uncertain: true, error: 'Pembatalan sudah diproses atau masih diperiksa. Jangan batalkan ulang.' }
  if (original?.status === 'DIBATALKAN') return { observed: true, scheduleId: id }
  if (!canCancelSession(original)) return { error: 'Hanya sesi yang masih aktif yang dapat dibatalkan di sini.' }
  if (typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 500) return { error: 'Isi alasan pembatalan sepanjang 3–500 karakter.' }
  locks.set(id, 'pending')
  let sent = false
  try {
    const latest = await getSchedule(id)
    if (latest.status === 'DIBATALKAN') { locks.set(id, 'observed'); return { observed: true, scheduleId: id } }
    if (scheduleEditVersion(latest) !== scheduleEditVersion(original)) { locks.delete(id); return { stale: true, error: 'Data sesi atau peserta berubah. Muat ulang dan tinjau kembali.' } }
    sent = true
    // One soft-cancel PATCH only. Never DELETE or loop over enrollments.
    const saved = scheduleFromApi(responseData(await api.patch('/schedules/' + encodeURIComponent(id), { status: 'DIBATALKAN', reason: reason.trim() })))
    if (!cancellationResponseMatches(original, saved)) { locks.set(id, 'uncertain'); return { uncertain: true, error: 'Hasil pembatalan belum lengkap. Periksa status sesi dan riwayatnya; jangan batalkan ulang.' } }
    locks.set(id, 'saved')
    return { saved: true, scheduleId: id }
  } catch (error) {
    const result = cancellationError(error, sent)
    if (result.uncertain) locks.set(id, 'uncertain'); else locks.delete(id)
    return result
  }
}
export async function inspectSessionCancellation(id, options = {}) {
  const [slot, history] = await Promise.all([getSchedule(id, options), getScheduleHistory(id, options)])
  return { slot, history, canceled: slot.status === 'DIBATALKAN', message: slot.status === 'DIBATALKAN' ? 'Sesi sekarang berstatus Dibatalkan. Periksa riwayat untuk memastikan perubahan.' : 'Sesi belum berstatus Dibatalkan. Hasil penyimpanan masih belum pasti; pembatalan ulang tetap dikunci.' }
}
