import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { isApiUuid } from '@/services/guardians'
import { scheduleDate, scheduleTime, scheduleWeekday, validScheduleDate } from '@/utils/scheduleDates'

export const scheduleStatusLabels = { DIBUKA: 'Dibuka', DITUTUP: 'Ditutup', DIBATALKAN: 'Dibatalkan', SELESAI: 'Selesai' }
export const confirmationLabels = { MENUNGGU: 'Menunggu', DIKONFIRMASI: 'Dikonfirmasi', DIBATALKAN: 'Dibatalkan' }
// Backend c0bf579 schedule.service.ts uses confirmationStatus != DIBATALKAN
// for active enrollments. The schema has no separate active/status field.
// Unknown values fail closed; scheduleFromApi validates the actual enum.
export const isActiveScheduleEnrollment = row => ['MENUNGGU', 'DIKONFIRMASI'].includes(row.confirmationStatus)
// A canceled session no longer has active participants, even though the
// backend intentionally preserves enrollment confirmation values for history.
export const activeSessionEnrollments = slot => slot.status === 'DIBATALKAN' ? [] : (slot.enrollments || []).filter(isActiveScheduleEnrollment)
const count = (value) => Number.isSafeInteger(value) && value >= 0
const timestamp = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value))

export function scheduleFromApi(row, detail = false) {
  if (!isApiUuid(row?.id) || !timestamp(row.startsAt) || !timestamp(row.endsAt) || Date.parse(row.endsAt) <= Date.parse(row.startsAt) || !timestamp(row.updatedAt) || !Object.hasOwn(scheduleStatusLabels, row.status) || !['STUDIO', 'VISIT'].includes(row.locationType) || !Number.isSafeInteger(row.capacity) || row.capacity < 1 || !count(row._count?.enrollments)) throw new Error('Format slot jadwal dari server tidak sesuai. Muat ulang data atau hubungi admin.')
  if (!isApiUuid(row.teacherId) || row.teacher?.id !== row.teacherId || typeof row.teacher.user?.name !== 'string' || !isApiUuid(row.instrumentId) || row.instrument?.id !== row.instrumentId || typeof row.instrument.name !== 'string') throw new Error('Relasi pengajar atau instrumen jadwal tidak sesuai.')
  if (row.locationType === 'STUDIO' && (!isApiUuid(row.studioId) || row.studio?.id !== row.studioId || typeof row.studio.name !== 'string')) throw new Error('Relasi studio jadwal tidak sesuai.')
  if (row.locationType === 'VISIT' && (row.studioId != null || typeof row.visitAddress !== 'string' || !row.visitAddress.trim())) throw new Error('Informasi Visit jadwal tidak sesuai.')
  const date = scheduleDate(row.startsAt)
  const result = {
    seriesId: isApiUuid(row.recurringScheduleId) ? row.recurringScheduleId : null, scheduleId: row.id, startsAt: row.startsAt, endsAt: row.endsAt, updatedAt: row.updatedAt,
    date, endDate: scheduleDate(row.endsAt), day: scheduleWeekday(date), startTime: scheduleTime(row.startsAt), endTime: scheduleTime(row.endsAt),
    durationMinutes: (Date.parse(row.endsAt) - Date.parse(row.startsAt)) / 60000,
    teacherId: row.teacherId, teacher: row.teacher.user.name, instrumentId: row.instrumentId, instrument: row.instrument.name,
    locationType: row.locationType === 'VISIT' ? 'visit' : 'studio', studioId: row.studioId || null, studio: row.locationType === 'STUDIO' ? row.studio.name : null,
    visitAddress: row.visitAddress || '', locationNotes: row.visitNotes || '', status: row.status,
    classCapacity: row.capacity, classUsed: row._count.enrollments, enrollments: null,
  }
  if (detail) {
    if (!Array.isArray(row.enrollments)) throw new Error('Detail siswa pada slot belum lengkap.')
    result.enrollments = row.enrollments.map((item) => {
      if (!isApiUuid(item.id) || item.scheduleId !== row.id || !isApiUuid(item.studentId) || item.student?.id !== item.studentId || typeof item.student.name !== 'string' || !Object.hasOwn(confirmationLabels, item.confirmationStatus)) throw new Error('Relasi enrollment siswa tidak sesuai.')
      return { enrollmentId: item.id, studentId: item.studentId, student: item.student.name, confirmationStatus: item.confirmationStatus }
    })
    if (new Set(result.enrollments.map((item) => item.enrollmentId)).size !== result.enrollments.length) throw new Error('Enrollment ganda pada respons server.')
    result.classUsed = result.enrollments.filter(isActiveScheduleEnrollment).length
  }
  return { ...result, classRemaining: Math.max(0, result.classCapacity - result.classUsed) }
}

export function scheduleQuery(filters) {
  const params = {}
  for (const key of ['teacherId', 'studioId']) if (filters[key]) {
    if (!isApiUuid(filters[key])) throw new Error('Filter master jadwal harus menggunakan UUID dari API.')
    params[key] = filters[key]
  }
  if (!timestamp(filters.from) || !timestamp(filters.to) || Date.parse(filters.from) > Date.parse(filters.to)) throw new Error('Batas periode jadwal tidak valid.')
  params.from = filters.from; params.to = filters.to
  return params
}
export async function getSchedules(filters, options = {}) {
  const rows = responseData(await api.get('/schedules', { ...options, params: scheduleQuery(filters) }))
  if (!Array.isArray(rows)) throw new Error('Format daftar jadwal dari server tidak sesuai.')
  const slots = rows.map((row) => scheduleFromApi(row))
  if (new Set(slots.map((row) => row.scheduleId)).size !== slots.length) throw new Error('Slot ganda pada daftar jadwal server.')
  return slots
}
export async function getSchedule(id, options = {}) {
  if (!isApiUuid(id)) throw new Error('Identitas slot jadwal tidak valid.')
  const slot = scheduleFromApi(responseData(await api.get(`/schedules/${encodeURIComponent(id)}`, options)), true)
  if (slot.scheduleId !== id) throw new Error('Identitas detail slot tidak sesuai permintaan.')
  return slot
}
export async function getScheduleHistory(id, options = {}) {
  if (!isApiUuid(id)) throw new Error('Identitas slot jadwal tidak valid.')
  const rows = responseData(await api.get(`/schedules/${encodeURIComponent(id)}/history`, options))
  if (!Array.isArray(rows) || rows.some((row) => !isApiUuid(row.id) || !timestamp(row.createdAt) || typeof row.action !== 'string' || typeof row.actor?.name !== 'string')) throw new Error('Format riwayat perubahan jadwal tidak sesuai.')
  return rows.map(({ id, action, reason, createdAt, actor }) => ({ id, action, reason: reason || '', createdAt, actorName: actor.name }))
}
export async function getStudioCapacity(date, startTime, { excludeScheduleId, ...options } = {}) {
  if (excludeScheduleId && !isApiUuid(excludeScheduleId)) throw new Error('Identitas sesi untuk pemeriksaan kapasitas tidak valid.')
  if (!validScheduleDate(date) || !/^([01]\d|2[0-3]):(00|30)$/.test(startTime)) throw new Error('Interval kapasitas tidak valid.')
  const data = responseData(await api.get('/capacity/studios', { ...options, params: { date, startTime, ...(excludeScheduleId ? { excludeScheduleId } : {}) } }))
  if (data.date !== date || data.startTime !== startTime || !Array.isArray(data.studios) || data.studios.some((row) => !isApiUuid(row.studioId) || typeof row.name !== 'string' || !count(row.used) || !Number.isSafeInteger(row.capacity) || row.capacity < 1 || !count(row.remaining) || typeof row.isFull !== 'boolean')) throw new Error('Format kapasitas studio dari server tidak sesuai.')
  return { date, startTime, endTime: data.endTime, studios: data.studios.map(({ studioId, name, used, capacity, remaining, isFull }) => ({ studioId, name, used, capacity, remaining, isFull })) }
}

export function enrollmentRows(slot, detailState = 'ready', detailError = '') {
  const base = { ...slot, enrollments: undefined, detailState, detailError }
  if (slot.status === 'DIBATALKAN') return [{ ...base, id: slot.scheduleId, enrollmentId: null, studentId: null, student: 'Sesi dibatalkan', confirmationStatus: null, rowType: 'canceled', classUsed: 0, classRemaining: 0 }]
  if (!slot.enrollments) return [{ ...base, id: slot.scheduleId, enrollmentId: null, studentId: null, student: detailState === 'limited' ? 'Detail siswa belum dimuat otomatis' : 'Data siswa belum berhasil dimuat', confirmationStatus: null, rowType: 'unavailable' }]
  const active = slot.enrollments.filter(isActiveScheduleEnrollment)
  // Keep an empty session visible even if its roster contains canceled history.
  if (!active.length) return [{ ...base, id: slot.scheduleId, enrollmentId: null, studentId: null, student: 'Belum ada peserta aktif', confirmationStatus: null, rowType: 'empty' }]
  return active.map((item) => ({ ...base, ...item, id: item.enrollmentId, rowType: 'enrollment' }))
}
export function filterApiScheduleRows(rows, filters) {
  const search = filters.search.trim().toLocaleLowerCase('id-ID')
  return rows.filter((row) => (!row.enrollmentId || isActiveScheduleEnrollment(row)) && (filters.day == null || row.day === filters.day) && (!filters.instrument || row.instrumentId === filters.instrument) && (filters.studio !== 'Visit' || row.locationType === 'visit') && (!search || (row.studentId && row.student.toLocaleLowerCase('id-ID').includes(search)) || row.teacher.toLocaleLowerCase('id-ID').includes(search)))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.scheduleId.localeCompare(b.scheduleId) || a.id.localeCompare(b.id))
}
export function apiScheduleStatistics(slots, today) {
  const active = [...new Map(slots.filter(slot => slot.status !== 'DIBATALKAN').map(slot => [slot.scheduleId, slot])).values()]
  return { total: active.length, today: active.filter((row) => row.date === today).length, upcoming: active.filter((row) => row.date > today).length, visit: active.filter((row) => row.locationType === 'visit').length }
}
export function scheduleApiError(error) {
  const status = error.response?.status
  const message = status === 401 ? 'Sesi Anda telah berakhir. Silakan masuk kembali.' : status === 403 ? 'Anda tidak memiliki izin untuk membaca jadwal ini.' : status === 404 ? 'Slot jadwal tidak ditemukan. Muat ulang daftar.' : status === 400 ? 'Filter atau identitas jadwal tidak valid.' : status === 429 ? 'Terlalu banyak permintaan. Silakan coba kembali beberapa saat lagi.' : status >= 500 ? 'Server belum dapat memuat data jadwal. Silakan coba kembali.' : error.request || error.code ? 'Tidak dapat memuat jadwal. Periksa koneksi dan backend lokal.' : error.message || 'Data jadwal belum dapat dimuat.'
  return { error: message }
}
