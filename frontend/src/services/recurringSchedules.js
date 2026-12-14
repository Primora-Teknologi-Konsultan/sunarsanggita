import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { isApiUuid } from '@/services/guardians'
import { getStudent } from '@/services/students'
import { getSchedule, getSchedules } from '@/services/schedules'
import { scheduleCreationPayload, validateScheduleCreation } from '@/services/scheduleCreation'
import { validScheduleDate, shiftScheduleDate } from '@/utils/scheduleDates'

export function recurringDates(form) {
  if (!validScheduleDate(form.date) || !validScheduleDate(form.untilDate)) return []
  const days = (Date.parse(`${form.untilDate}T12:00:00+08:00`) - Date.parse(`${form.date}T12:00:00+08:00`)) / 86400000
  if (days < 0 || days > 366) return []
  return Array.from({ length: Math.floor(days / 7) + 1 }, (_, n) => shiftScheduleDate(form.date, n * 7))
}
export async function getRecurringSchedules(options = {}) {
  const rows = responseData(await api.get('/schedules/recurring', options))
  if (!Array.isArray(rows) || rows.some(row => !isApiUuid(row.id) || !Array.isArray(row.sessions))) throw new Error('Daftar jadwal berulang belum dapat diperiksa.')
  return rows
}
export async function createRecurringSchedule(form, catalogs) {
  const errors = validateScheduleCreation(form, catalogs), dates = recurringDates(form)
  if (!dates.length) errors.untilDate = 'Pilih tanggal akhir setelah atau sama dengan tanggal mulai, maksimal 366 hari.'
  if (Object.keys(errors).length) return { errors }
  let posted = false
  try {
    const latest = await getStudent(form.studentId)
    if (latest.primaryInstrumentId !== form.instrumentId) return { errors: { studentId: 'Instrumen utama berubah. Muat ulang pilihan siswa.' } }
    const freshErrors = validateScheduleCreation(form, { ...catalogs, students: [latest] })
    if (Object.keys(freshErrors).length) return { errors: freshErrors }
    await getRecurringSchedules()
    const single = scheduleCreationPayload(form, catalogs)
    const { startsAt: _start, endsAt: _end, ...fields } = single
    void _start; void _end
    const payload = { ...fields, firstDate: form.date, untilDate: form.untilDate, startTime: form.startTime, durationMinutes: Number(form.durationMinutes) }
    posted = true
    const data = responseData(await api.post('/schedules/recurring-with-enrollment', payload))
    if (!isApiUuid(data.template?.id) || data.generatedSessions !== dates.length || !Array.isArray(data.sessionIds) || data.sessionIds.length !== dates.length || new Set(data.sessionIds).size !== dates.length || data.sessionIds.some(id => !isApiUuid(id))) return { uncertain: true, error: 'Hasil jadwal berulang belum dapat dipastikan. Periksa daftar sebelum melanjutkan.' }
    const first = await getSchedule(data.sessionIds[0])
    const enrollment = first.enrollments.find(row => row.studentId === form.studentId)
    if (!enrollment) return { uncertain: true, error: 'Jadwal tersimpan tetapi pendaftaran belum dapat diverifikasi. Periksa daftar.' }
    return { created: { scheduleId: first.scheduleId, enrollmentId: enrollment.enrollmentId, seriesId: data.template.id, generatedSessions: data.generatedSessions, sessionIds: data.sessionIds, date: form.date } }
  } catch (error) {
    // A recurring failure can involve incomplete compensating cleanup. Never unlock retry.
    return { uncertain: posted, error: posted ? 'Hasil pembuatan seri perlu diperiksa. Sebagian pertemuan mungkin sudah tersimpan. Jangan menyimpan ulang; periksa daftar dan hubungi admin teknis bila belum jelas.' : error.response?.data?.message || 'Pilihan belum dapat diperiksa. Periksa koneksi dan coba lagi.' }
  }
}
export async function inspectRecurringSchedule(form) {
  const rows = await getRecurringSchedules()
  const slots = await getSchedules({ from: `${form.date}T00:00:00+08:00`, to: `${form.untilDate}T23:59:59.999+08:00`, teacherId: form.teacherId })
  const candidates = rows.filter(row => row.studentId === form.studentId && row.teacherId === form.teacherId && row.instrumentId === form.instrumentId && row.startTime === form.startTime)
  return { message: `Ditemukan ${candidates.length} seri dengan siswa, pengajar, instrumen dan jam yang sesuai, serta ${slots.length} sesi pengajar pada periode tersebut. Kecocokan ini belum membuktikan hasil penyimpanan. Periksa tanggal dan seluruh pertemuan di daftar. Penyimpanan ulang tetap dikunci untuk mencegah duplikasi.` }
}
