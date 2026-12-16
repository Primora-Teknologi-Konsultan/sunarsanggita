import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { getSchedule, scheduleFromApi } from '@/services/schedules'
import { availableScheduleStudios, creationTimeOptions, scheduleCreationRules, scheduleCreationTimes, scheduleDurationOptions } from '@/services/scheduleCreation'
import { scheduleFormMessage } from '@/utils/creationCapacity'
import { validScheduleDate } from '@/utils/scheduleDates'

export const activeEditParticipants = slot => slot.enrollments.filter(row => row.confirmationStatus !== 'DIBATALKAN')
export function scheduleEditEligibility(slot, now = Date.now()) {
  if (!['DIBUKA', 'DITUTUP'].includes(slot.status)) return 'Hanya sesi aktif yang dapat diedit.'
  if (Date.parse(slot.startsAt) <= Number(now)) return 'Sesi yang sudah dimulai belum dapat diedit. Hubungi admin untuk penyesuaian.'
  return ''
}
export function scheduleEditForm(slot) {
  return { teacherId: slot.teacherId, instrumentId: slot.instrumentId, date: slot.date, startTime: slot.startTime, durationMinutes: String(slot.durationMinutes), locationType: slot.locationType.toUpperCase(), studioId: slot.studioId || '', visitAddress: slot.visitAddress || '', visitNotes: slot.locationNotes || '', capacity: String(slot.classCapacity), reason: '' }
}
export function editTeacherOptions(slot, catalogs) {
  return catalogs.teachers.filter(row => row.isActive && row.userIsActive && row.instrumentIds.includes(slot.instrumentId))
}
export function validateScheduleEdit(form, slot, catalogs, now = Date.now()) {
  const errors = {}
  const eligibility = scheduleEditEligibility(slot, now)
  if (eligibility) errors.session = eligibility
  if (form.instrumentId !== slot.instrumentId) errors.instrument = 'Instrumen sesi tidak dapat diubah melalui form ini.'
  if (!editTeacherOptions(slot, catalogs).some(row => row.id === form.teacherId)) errors.teacherId = 'Pilih pengajar aktif yang sesuai dengan instrumen sesi.'
  if (!validScheduleDate(form.date)) errors.date = 'Pilih tanggal les yang valid dalam WITA.'
  const times = scheduleCreationTimes(form, slot.durationMinutes)
  if (!times) errors.startTime = 'Periksa tanggal, durasi, dan jam mulai. Gunakan interval 30 menit.'
  else if (Date.parse(times.startsAt) <= Number(now)) errors.date = 'Pilih tanggal dan jam yang belum berlangsung.'
  if (!scheduleDurationOptions(slot.durationMinutes).includes(Number(form.durationMinutes))) errors.durationMinutes = 'Pilih durasi yang tersedia pada daftar.'
  if (!creationTimeOptions.includes(form.startTime)) errors.startTime = 'Pilih jam mulai pada interval 30 menit.'
  const capacity = Number(form.capacity), enrolled = activeEditParticipants(slot).length
  if (!String(form.capacity).trim() || !Number.isSafeInteger(capacity) || capacity < Math.max(1, enrolled) || capacity > scheduleCreationRules.maxStoredCapacity) errors.capacity = `Jumlah maksimal siswa minimal ${Math.max(1, enrolled)}, tanpa desimal.`
  if (!['STUDIO', 'VISIT'].includes(form.locationType)) errors.location = 'Pilih Studio atau Visit.'
  if (form.locationType === 'STUDIO') {
    const studio = availableScheduleStudios(form.teacherId, catalogs).find(row => row.id === form.studioId)
    if (!studio) errors.location = 'Pilih Studio aktif sesuai penempatan pengajar.'
    else if (capacity > studio.maxCapacity) errors.capacity = `Jumlah maksimal siswa tidak boleh melebihi kapasitas Studio (${studio.maxCapacity}).`
  } else if (form.locationType === 'VISIT') {
    if (form.visitAddress.trim().length < 10 || form.visitAddress.trim().length > 500) errors.visitAddress = 'Alamat Visit harus terdiri dari 10–500 karakter.'
    if (form.visitNotes.trim().length > 1000) errors.visitNotes = 'Catatan lokasi maksimal 1.000 karakter.'
  }
  if (form.reason.trim() && (form.reason.trim().length < 3 || form.reason.trim().length > 500)) errors.reason = 'Alasan perubahan terdiri dari 3–500 karakter jika diisi.'
  return errors
}
const scalar = (slot, key) => key === 'capacity' ? slot.classCapacity : key === 'locationType' ? slot.locationType.toUpperCase() : key === 'visitNotes' ? slot.locationNotes || null : key === 'visitAddress' ? slot.visitAddress || null : slot[key]
export function scheduleEditPatch(form, slot) {
  const times = scheduleCreationTimes(form, slot.durationMinutes)
  if (!times) return {}
  const candidate = { teacherId: form.teacherId, startsAt: times.startsAt, endsAt: times.endsAt, locationType: form.locationType, studioId: form.locationType === 'STUDIO' ? form.studioId : null, visitAddress: form.locationType === 'VISIT' ? form.visitAddress.trim() : null, visitNotes: form.locationType === 'VISIT' ? form.visitNotes.trim() || null : null, capacity: Number(form.capacity) }
  const patch = Object.fromEntries(Object.entries(candidate).filter(([key, value]) => key === 'startsAt' || key === 'endsAt' ? Date.parse(value) !== Date.parse(slot[key]) : value !== (scalar(slot, key) ?? null)))
  if (Object.keys(patch).length && form.reason.trim()) patch.reason = form.reason.trim()
  return patch
}
export function scheduleEditVersion(slot) {
  return JSON.stringify([slot.updatedAt, slot.startsAt, slot.endsAt, slot.teacherId, slot.instrumentId, slot.locationType, slot.studioId, slot.visitAddress, slot.locationNotes, slot.classCapacity, slot.status, slot.enrollments.map(row => [row.enrollmentId, row.studentId, row.confirmationStatus]).sort((a,b) => a[0].localeCompare(b[0]))])
}
export function editPatchMatches(slot, patch) {
  return Object.entries(patch).every(([key,value]) => key === 'reason' || (key === 'startsAt' || key === 'endsAt' ? Date.parse(slot[key]) === Date.parse(value) : (scalar(slot,key) ?? null) === value))
}
export function scheduleEditError(error, sent = false) {
  const status = error.response?.status
  if (sent && (!status || status >= 500)) return { uncertain: true, error: 'Hasil perubahan belum dapat dipastikan. Jangan simpan ulang. Periksa jadwal dan riwayatnya terlebih dahulu.' }
  const text = status === 401 ? 'Sesi Anda telah berakhir. Silakan masuk kembali.' : status === 403 ? 'Anda tidak memiliki izin untuk mengubah jadwal.' : status === 429 ? 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.' : [400,404,409].includes(status) ? error.response?.data?.message || 'Perubahan ditolak. Periksa waktu, peserta, pengajar, dan kapasitas.' : error.request || error.code ? 'Jadwal belum dapat diperiksa. Periksa koneksi Anda dan coba lagi.' : error.message || 'Perubahan belum berhasil disimpan.'
  return { error: scheduleFormMessage(text) }
}
export async function updateSharedSchedule(form, original, catalogs) {
  const errors = validateScheduleEdit(form, original, catalogs)
  if (Object.keys(errors).length) return { errors }
  const patch = scheduleEditPatch(form, original)
  if (!Object.keys(patch).length) return { noop: true }
  let sent = false
  try {
    const current = await getSchedule(original.scheduleId)
    if (scheduleEditVersion(current) !== scheduleEditVersion(original)) return { stale: true, error: 'Data sesi atau peserta berubah. Muat ulang data sesi sebelum melanjutkan.' }
    const latestErrors = validateScheduleEdit(form, current, catalogs)
    if (Object.keys(latestErrors).length) return { errors: latestErrors }
    sent = true
    const updated = scheduleFromApi(responseData(await api.patch('/schedules/'+encodeURIComponent(original.scheduleId), patch)))
    if (updated.scheduleId !== original.scheduleId || updated.seriesId !== original.seriesId || updated.status !== original.status || updated.instrumentId !== original.instrumentId || !editPatchMatches(updated, patch)) return { uncertain: true, patch, error: 'Hasil perubahan belum sesuai. Periksa jadwal dan riwayatnya; jangan simpan ulang.' }
    return { saved: { scheduleId: updated.scheduleId, date: updated.date }, patch }
  } catch (error) { return { ...scheduleEditError(error, sent), patch } }
}
export async function inspectScheduleEdit(scheduleId, patch, options = {}) {
  const slot = await getSchedule(scheduleId, options)
  return { slot, matches: editPatchMatches(slot, patch), message: editPatchMatches(slot, patch) ? 'Data jadwal saat ini sesuai perubahan yang Anda ajukan. Buka Detail untuk memeriksa riwayatnya.' : 'Data jadwal belum sesuai perubahan yang Anda ajukan. Hasil penyimpanan belum pasti. Jangan simpan ulang; periksa Detail dan riwayat bersama admin.' }
}
