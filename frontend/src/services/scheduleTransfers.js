import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { isApiUuid } from '@/services/guardians'
import { getStudent } from '@/services/students'
import { getSchedule } from '@/services/schedules'
import { scheduleEditVersion } from '@/services/scheduleEditing'
import { scheduleDate, scheduleTime, validScheduleDate } from '@/utils/scheduleDates'
import { scheduleFormMessage } from '@/utils/creationCapacity'

const transferLocks = new Map()
export const transferLock = id => transferLocks.get(id)
export const activeTransferEnrollment = row => row.confirmationStatus !== 'DIBATALKAN'
export async function getTransferEnrollment(id, options = {}) {
  if (!isApiUuid(id)) throw new Error('Pilih siswa dari daftar jadwal.')
  const row = responseData(await api.get('/enrollments/' + encodeURIComponent(id), options))
  if (row?.id !== id || !isApiUuid(row.studentId) || !isApiUuid(row.scheduleId) || !['MENUNGGU', 'DIKONFIRMASI', 'DIBATALKAN'].includes(row.confirmationStatus) || !['BELUM_DICATAT', 'HADIR', 'TIDAK_HADIR'].includes(row.attendanceStatus)) throw new Error('Data pendaftaran siswa belum lengkap. Muat ulang Detail.')
  return { enrollmentId: row.id, studentId: row.studentId, scheduleId: row.scheduleId, confirmationStatus: row.confirmationStatus, attendanceStatus: row.attendanceStatus }
}
export function transferSourceError(enrollment, source, student) {
  if (enrollment.scheduleId !== source.scheduleId || student.id !== enrollment.studentId || !source.enrollments.some(row => row.enrollmentId === enrollment.enrollmentId && row.studentId === student.id && activeTransferEnrollment(row))) return 'Siswa tidak lagi terdaftar aktif pada sesi ini. Muat ulang Detail.'
  if (!activeTransferEnrollment(enrollment) || enrollment.attendanceStatus !== 'BELUM_DICATAT' || !['DIBUKA', 'DITUTUP'].includes(source.status)) return 'Hanya siswa dengan pendaftaran aktif dan kehadiran yang belum dicatat yang dapat dipindahkan.'
  if (student.status !== 'AKTIF' || !(student.guardian?.whatsapp || student.whatsapp)) return 'Siswa harus berstatus Aktif dan memiliki nomor kontak sebelum dipindahkan.'
  return ''
}
export function transferTargetError(target, source, student) {
  if (target.scheduleId === source.scheduleId) return 'Pilih sesi tujuan yang berbeda.'
  if (target.status !== 'DIBUKA') return 'Sesi tujuan belum dibuka.'
  if (!student.instruments.some(row => row.id === target.instrumentId)) return 'Instrumen sesi tujuan tidak sesuai dengan siswa.'
  if (target.enrollments?.some(row => row.studentId === student.id && activeTransferEnrollment(row))) return 'Siswa sudah terdaftar pada sesi tujuan.'
  if (target.classRemaining < 1) return 'Sesi tujuan sudah penuh.'
  return ''
}
export function transferRange(first, last) {
  if (!validScheduleDate(first) || !validScheduleDate(last) || last < first) throw new Error('Periksa tanggal awal dan akhir pencarian.')
  return { from: first + 'T00:00:00+08:00', to: last + 'T23:59:59.999+08:00' }
}
export async function getTransferContext(enrollmentId, sourceId, options = {}) {
  const enrollment = await getTransferEnrollment(enrollmentId, options)
  const [source, student] = await Promise.all([getSchedule(sourceId, options), getStudent(enrollment.studentId, options)])
  const error = transferSourceError(enrollment, source, student)
  if (error) throw new Error(error)
  return { enrollment, source, student }
}
export function transferCapacityIntervals(target) {
  const start = Math.floor(Date.parse(target.startsAt) / 1800000) * 1800000, end = Date.parse(target.endsAt)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end - start > 86400000) throw new Error('Durasi sesi tujuan belum dapat diperiksa.')
  const result = []
  for (let time = start; time < end; time += 1800000) result.push({ time, date: scheduleDate(time), startTime: scheduleTime(time) })
  return result
}
export async function previewTransferCapacity(reader, source, target, options = {}) {
  if (target.locationType === 'visit') return { visit: true, available: true, intervals: [] }
  const intervals = transferCapacityIntervals(target)
  // reader queue limits concurrency to three. Count all other source students;
  // release only the selected student's seat when source/target overlap.
  const rows = await Promise.all(intervals.map(async interval => {
    const data = await reader.capacity(interval.date, interval.startTime, options)
    const studio = data.studios.find(row => row.studioId === target.studioId)
    if (!studio) throw new Error('Kapasitas Studio tujuan belum tersedia.')
    const released = source.locationType === 'studio' && source.studioId === target.studioId && Date.parse(source.startsAt) < interval.time + 1800000 && Date.parse(source.endsAt) > interval.time ? 1 : 0
    return { ...interval, capacity: studio.capacity, used: studio.used, remaining: Math.max(0, Math.min(studio.remaining, studio.capacity - studio.used) + released) }
  }))
  return { available: rows.every(row => row.remaining >= 1), remaining: Math.min(...rows.map(row => row.remaining)), intervals: rows }
}
export function transferFailure(error, sent = false) {
  const status = error.response?.status
  if (sent && (!status || status >= 500)) return { uncertain: true, error: 'Hasil pemindahan belum dapat dipastikan. Jangan pindahkan ulang. Periksa kedua sesi dan riwayatnya terlebih dahulu.' }
  return { error: scheduleFormMessage(status === 401 ? 'Sesi Anda telah berakhir. Silakan masuk kembali.' : status === 403 ? 'Anda tidak memiliki izin untuk memindahkan siswa.' : status === 429 ? 'Terlalu banyak permintaan. Tunggu beberapa saat sebelum mencoba kembali.' : [400, 404, 409].includes(status) ? error.response?.data?.message || 'Pemindahan ditolak. Periksa bentrok waktu, instrumen, dan kapasitas.' : error.message || 'Data belum dapat dimuat. Periksa koneksi Anda dan coba lagi.') }
}
async function performTransfer(context, target, reason) {
  const errors = transferSourceError(context.enrollment, context.source, context.student) || transferTargetError(target, context.source, context.student)
  if (errors || !reason.trim() || reason.trim().length > 1000) return { error: errors || 'Isi alasan pemindahan sepanjang 1–1.000 karakter.' }
  let sent = false
  try {
    const latest = await getTransferContext(context.enrollment.enrollmentId, context.source.scheduleId)
    const destination = await getSchedule(target.scheduleId)
    if (scheduleEditVersion(latest.source) !== scheduleEditVersion(context.source) || scheduleEditVersion(destination) !== scheduleEditVersion(target)) return { stale: true, error: 'Data sesi atau peserta berubah. Muat ulang pilihan dan tinjau kembali sebelum memindahkan siswa.' }
    const error = transferTargetError(destination, latest.source, latest.student)
    if (error) return { stale: true, error }
    sent = true
    const data = responseData(await api.post('/enrollments/' + encodeURIComponent(context.enrollment.enrollmentId) + '/transfer', { targetScheduleId: target.scheduleId, reason: reason.trim() }))
    const enrollment = data?.enrollment
    if (data?.sourceEnrollmentId !== context.enrollment.enrollmentId || data.sourceScheduleId !== context.source.scheduleId || data.targetScheduleId !== target.scheduleId || !isApiUuid(enrollment?.id) || enrollment.scheduleId !== target.scheduleId || enrollment.studentId !== context.student.id || !['MENUNGGU', 'DIKONFIRMASI'].includes(enrollment.confirmationStatus) || enrollment.attendanceStatus !== 'BELUM_DICATAT') return { uncertain: true, error: 'Hasil pemindahan belum lengkap. Periksa kedua sesi; jangan simpan ulang.' }
    return { saved: { sourceEnrollmentId: data.sourceEnrollmentId, sourceScheduleId: data.sourceScheduleId, targetScheduleId: data.targetScheduleId, enrollmentId: enrollment.id, studentId: enrollment.studentId } }
  } catch (error) { return transferFailure(error, sent) }
}
export async function transferStudent(context, target, reason) {
  const id = context?.enrollment?.enrollmentId
  if (transferLocks.has(id)) return { uncertain: true, error: 'Pemindahan sudah diproses atau masih diperiksa. Jangan simpan ulang; periksa kedua sesi.' }
  transferLocks.set(id, 'pending')
  try {
    const result = await performTransfer(context, target, reason)
    if (result.uncertain || result.saved) transferLocks.set(id, result.saved ? 'saved' : 'uncertain')
    else transferLocks.delete(id)
    return result
  } catch (error) { transferLocks.delete(id); throw error }
}
export async function inspectTransfer(context, targetId) {
  const [enrollment, source, target] = await Promise.all([getTransferEnrollment(context.enrollment.enrollmentId), getSchedule(context.source.scheduleId), getSchedule(targetId)])
  const registered = target.enrollments.find(row => row.studentId === context.student.id && activeTransferEnrollment(row))
  // Current state alone cannot prove which request caused it (no idempotency key).
  return { source, target, moved: enrollment.confirmationStatus === 'DIBATALKAN' && Boolean(registered), message: enrollment.confirmationStatus === 'DIBATALKAN' && registered ? 'Siswa sekarang tidak aktif di sesi asal dan sudah terdaftar di sesi tujuan. Periksa riwayat kedua sesi. Pemindahan ulang tetap dikunci.' : 'Hasil pemindahan masih belum dapat dipastikan. Pemindahan ulang tetap dikunci. Periksa kedua sesi bersama pengelola aplikasi.' }
}
