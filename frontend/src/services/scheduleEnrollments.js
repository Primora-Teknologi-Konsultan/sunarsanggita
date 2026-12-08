import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { isApiUuid } from '@/services/guardians'
import { getStudent } from '@/services/students'
import { getSchedule } from '@/services/schedules'

const active = (enrollment) => enrollment.confirmationStatus !== 'DIBATALKAN'
export function canEnrollStudent(student, schedule) {
  // enroll() is stricter than createWithEnrollment(): additional students must be AKTIF.
  return student.status === 'AKTIF' && student.instruments.some((row) => row.id === schedule.instrumentId) && Boolean(student.guardian?.whatsapp || student.whatsapp) && !schedule.enrollments.some((row) => row.studentId === student.id)
}
export function enrollmentError(error, posted = false) {
  const status = error.response?.status
  if (posted && (!status || status >= 500)) return { uncertain: true, error: 'Status pendaftaran belum dapat dipastikan. Sesi dan siswa sebelumnya tetap dipertahankan. Periksa kondisi sesi melalui GET sebelum mencoba kembali; tidak ada POST ulang otomatis.' }
  return { error: status === 401 ? 'Sesi Login telah berakhir. Silakan masuk kembali.' : status === 403 ? 'Anda tidak memiliki izin untuk menambah siswa ke sesi.' : status === 429 ? 'Terlalu banyak permintaan. Tunggu sebelum mencoba kembali.' : [400, 404, 409].includes(status) ? error.response.data?.message || 'Pendaftaran ditolak server. Periksa siswa, instrumen, bentrok dan kapasitas.' : !status ? 'Kondisi sesi belum dapat diperiksa. Periksa koneksi. Belum ada POST pendaftaran yang dikirim.' : 'Server belum dapat memeriksa sesi. Belum ada POST pendaftaran yang dikirim.' }
}
function sameSession(a, b) {
  return ['scheduleId', 'startsAt', 'endsAt', 'teacherId', 'instrumentId', 'studioId', 'locationType', 'visitAddress', 'locationNotes', 'classCapacity', 'status'].every((key) => a[key] === b[key])
}
export async function addStudentToSchedule(schedule, studentId) {
  if (!isApiUuid(schedule?.scheduleId) || !isApiUuid(studentId)) return { error: 'Pilih siswa dan sesi dengan identitas API yang valid.' }
  let posted = false
  try {
    const latest = await getSchedule(schedule.scheduleId)
    const existing = latest.enrollments.find((row) => row.studentId === studentId)
    if (existing && active(existing)) return { registered: existing, observed: true }
    if (existing) return { error: 'Siswa mempunyai enrollment dibatalkan pada sesi ini. Aktivasi ulang belum termasuk cakupan fitur.', needsRefresh: true }
    if (!sameSession(latest, schedule)) return { error: 'Informasi sesi berubah. Muat ulang Detail dan periksa waktu, pengajar, lokasi serta kapasitas sebelum menambahkan siswa.', needsRefresh: true }
    if (latest.status !== 'DIBUKA' || latest.classRemaining <= 0) return { error: 'Sesi tidak dibuka atau kapasitas kelas sudah penuh.', needsRefresh: true }
    const student = await getStudent(studentId)
    if (!canEnrollStudent(student, latest)) return { error: 'Siswa harus berstatus Aktif, memiliki kontak dan instrumen sesi, serta belum terdaftar. Muat ulang katalog siswa.' }
    posted = true
    // Exactly one enrollment per explicitly confirmed action. No retry or slot creation.
    const row = responseData(await api.post(`/schedules/${encodeURIComponent(schedule.scheduleId)}/enrollments`, { studentId, type: 'REGULER' }))
    if (!isApiUuid(row?.id) || row.scheduleId !== schedule.scheduleId || row.studentId !== studentId || !active(row) || !['MENUNGGU', 'DIKONFIRMASI'].includes(row.confirmationStatus)) return { uncertain: true, error: 'Respons pendaftaran belum sesuai kontrak. Periksa Detail sesi sebelum melakukan POST ulang.' }
    return { registered: { enrollmentId: row.id, studentId, student: student.name, confirmationStatus: row.confirmationStatus } }
  } catch (error) { return enrollmentError(error, posted) }
}
export async function inspectEnrollment(scheduleId, studentId) {
  if (!isApiUuid(scheduleId) || !isApiUuid(studentId)) throw new Error('Identitas sesi atau siswa tidak valid.')
  const schedule = await getSchedule(scheduleId) // Deliberately bypass the reader cache.
  const registered = schedule.enrollments.find((row) => row.studentId === studentId && active(row))
  return { schedule, registered: registered || null, canTry: !schedule.enrollments.some((row) => row.studentId === studentId) && schedule.status === 'DIBUKA' && schedule.classRemaining > 0 }
}
