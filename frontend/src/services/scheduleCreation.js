import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { isApiUuid } from '@/services/guardians'
import { getStudent } from '@/services/students'
import { getSchedule, getSchedules } from '@/services/schedules'
import { validScheduleDate, scheduleDate, scheduleTime } from '@/utils/scheduleDates'

// Mirrors the audited local runtime. No public rules endpoint exists yet.
// PostgreSQL/Prisma Int bounds are technical, not a Visit business capacity rule.
export const scheduleCreationRules = { durationMinutes: [30, 60, 90, 120], maxStoredCapacity: 2147483647, enrollmentType: 'REGULER', timeStepMinutes: 30 }
export const creationTimeOptions = Array.from({ length: 48 }, (_, n) => `${String(Math.floor(n / 2)).padStart(2, '0')}:${n % 2 ? '30' : '00'}`)
export const eligibleScheduleStudent = (student) => student && !['NONAKTIF', 'BERHENTI', 'TIDAK_LANJUT'].includes(student.status)
export const emptyApiScheduleForm = () => ({ studentId: '', teacherId: '', instrumentId: '', date: '', startTime: '', durationMinutes: '', capacity: '', locationType: 'STUDIO', studioId: '', visitAddress: '', visitNotes: '' })
export function primaryScheduleInstrument(student, instruments) {
  return student?.primaryInstrumentId ? instruments.find((row) => row.id === student.primaryInstrumentId && row.isActive) || null : null
}
export function availableScheduleTeachers(student, catalogs) {
  const instrument = primaryScheduleInstrument(student, catalogs.instruments)
  return instrument ? catalogs.teachers.filter((row) => row.isActive && row.userIsActive && row.instrumentIds.includes(instrument.id)) : []
}
export function availableScheduleStudios(teacherId, catalogs) {
  const teacher = catalogs.teachers.find((row) => row.id === teacherId && row.isActive && row.userIsActive)
  return catalogs.studios.filter((row) => row.isActive && teacher?.studioIds.includes(row.id))
}
export function reconcileScheduleCreationForm(form, catalogs) {
  const student = catalogs.students.find((row) => row.id === form.studentId)
  const instrumentId = primaryScheduleInstrument(student, catalogs.instruments)?.id || ''
  const teacherId = (form.instrumentId === instrumentId && availableScheduleTeachers(student, catalogs).some((row) => row.id === form.teacherId)) ? form.teacherId : ''
  const studioId = form.locationType === 'STUDIO' && availableScheduleStudios(teacherId, catalogs).some((row) => row.id === form.studioId) ? form.studioId : ''
  return { ...form, instrumentId, teacherId, studioId }
}
export function changeScheduleCreationForm(form, key, value, catalogs) {
  let next = { ...form, [key]: value }
  if (key === 'studentId') next.instrumentId = primaryScheduleInstrument(catalogs.students.find((row) => row.id === value), catalogs.instruments)?.id || ''
  if (key === 'location') next = { ...form, locationType: value === 'Visit' ? 'VISIT' : 'STUDIO', studioId: value === 'Visit' ? '' : value }
  next = reconcileScheduleCreationForm(next, catalogs)
  if (next.locationType === 'STUDIO') { next.visitAddress = ''; next.visitNotes = '' }
  return next
}
// Editing can retain a stored duration when both endpoints still fit the 30-minute grid.
export function scheduleDurationOptions(storedDurationMinutes) {
  const { durationMinutes, timeStepMinutes } = scheduleCreationRules
  if (!Number.isSafeInteger(storedDurationMinutes) || storedDurationMinutes <= 0 || storedDurationMinutes % timeStepMinutes !== 0 || durationMinutes.includes(storedDurationMinutes)) return durationMinutes
  return [...durationMinutes, storedDurationMinutes].sort((a, b) => a - b)
}

export function scheduleCreationTimes(form, storedDurationMinutes) {
  if (!validScheduleDate(form.date) || !creationTimeOptions.includes(form.startTime) || !scheduleDurationOptions(storedDurationMinutes).includes(Number(form.durationMinutes))) return null
  const startsAt = `${form.date}T${form.startTime}:00+08:00`
  const end = new Date(Date.parse(startsAt) + Number(form.durationMinutes) * 60000)
  return { startsAt, endsAt: `${scheduleDate(end)}T${scheduleTime(end)}:00+08:00`, endDate: scheduleDate(end), endTime: scheduleTime(end) }
}
export function scheduleCreationIntervals(form, storedDurationMinutes) {
  const time = scheduleCreationTimes(form, storedDurationMinutes)
  if (!time) return []
  const intervals = []
  for (let start = Date.parse(time.startsAt); start < Date.parse(time.endsAt); start += 1800000) intervals.push({ date: scheduleDate(start), startTime: scheduleTime(start), endDate: scheduleDate(start + 1800000), endTime: scheduleTime(start + 1800000) })
  return intervals
}
export function validateScheduleCreation(form, catalogs) {
  const errors = {}, student = catalogs.students.find((row) => row.id === form.studentId)
  if (!isApiUuid(form.studentId) || !eligibleScheduleStudent(student)) errors.studentId = 'Pilih siswa yang memenuhi status penjadwalan backend.'
  const instrument = primaryScheduleInstrument(student, catalogs.instruments)
  if (student && !instrument) errors.studentId = 'Instrumen utama siswa belum tersedia atau tidak aktif. Periksa Data Siswa dan muat ulang pilihan.'
  if (student && !(student.guardian ? student.guardian.whatsapp : student.whatsapp)) errors.studentId = 'Siswa belum memiliki kontak WhatsApp sendiri atau wali. Perbarui Data Siswa terlebih dahulu.'
  if (!availableScheduleTeachers(student, catalogs).some((row) => row.id === form.teacherId)) errors.teacherId = 'Pilih pengajar aktif yang menguasai instrumen utama siswa.'
  if (!validScheduleDate(form.date)) errors.date = 'Pilih tanggal les yang valid dalam WITA.'
  if (!creationTimeOptions.includes(form.startTime)) errors.startTime = 'Pilih jam mulai pada interval 30 menit.'
  if (!scheduleCreationRules.durationMinutes.includes(Number(form.durationMinutes))) errors.durationMinutes = 'Pilih durasi 30, 60, 90, atau 120 menit sesuai konfigurasi saat ini.'
  const capacity = Number(form.capacity)
  if (!String(form.capacity).trim() || !Number.isInteger(capacity) || capacity < 1 || capacity > scheduleCreationRules.maxStoredCapacity) errors.capacity = 'Kapasitas sesi wajib berupa bilangan bulat positif yang dapat disimpan server.'
  const studio = catalogs.studios.find((row) => row.id === form.studioId)
  if (form.locationType === 'STUDIO' && studio && capacity > studio.maxCapacity) errors.capacity = `Kapasitas sesi tidak boleh melebihi kapasitas fisik Studio (${studio.maxCapacity}).`
  if (!['STUDIO', 'VISIT'].includes(form.locationType)) errors.location = 'Pilih Studio atau Visit.'
  if (form.locationType === 'STUDIO' && !availableScheduleStudios(form.teacherId, catalogs).some((row) => row.id === form.studioId)) errors.location = 'Pilih studio aktif sesuai penempatan pengajar.'
  if (form.locationType === 'VISIT') {
    if (form.visitAddress.trim().length < 10 || form.visitAddress.trim().length > 500) errors.visitAddress = 'Alamat Visit harus terdiri dari 10–500 karakter.'
    if (form.visitNotes.trim().length > 1000) errors.visitNotes = 'Catatan Visit maksimal 1.000 karakter.'
  }
  return errors
}
export function scheduleCreationPayload(form, catalogs) {
  return {
    studentId: form.studentId, instrumentId: primaryScheduleInstrument(catalogs.students.find((row) => row.id === form.studentId), catalogs.instruments)?.id,
    teacherId: form.teacherId, startsAt: scheduleCreationTimes(form)?.startsAt, endsAt: scheduleCreationTimes(form)?.endsAt,
    locationType: form.locationType, studioId: form.locationType === 'STUDIO' ? form.studioId : null,
    ...(form.locationType === 'VISIT' ? { visitAddress: form.visitAddress.trim(), visitNotes: form.visitNotes.trim() || null } : {}),
    capacity: Number(form.capacity), enrollmentType: scheduleCreationRules.enrollmentType,
  }
}
export function scheduleCreationError(error, posted = false) {
  const status = error.response?.status
  if (posted && (!status || status >= 500)) return { uncertain: true, error: 'Status penyimpanan belum dapat dipastikan. Jangan langsung menyimpan ulang. Periksa daftar jadwal melalui tombol di bawah terlebih dahulu.' }
  const message = error.response?.data?.message
  let text = status === 401 ? 'Sesi telah berakhir. Silakan masuk kembali.' : status === 403 ? 'Anda tidak memiliki izin untuk menambahkan jadwal.' : status === 429 ? 'Terlalu banyak permintaan. Silakan coba kembali beberapa saat lagi.' : status === 404 ? message || 'Data master tidak ditemukan atau tidak lagi memenuhi syarat. Muat ulang pilihan.' : status === 400 || status === 409 ? message || 'Jadwal ditolak server. Periksa pilihan siswa, pengajar, lokasi dan waktu.' : status >= 500 ? 'Server belum dapat memeriksa data. Belum ada POST jadwal yang dikirim.' : error.request || error.code ? 'Tidak dapat memeriksa data. Periksa koneksi. Belum ada POST jadwal yang dikirim.' : error.message || 'Data jadwal belum dapat diproses.'
  const errors = {}
  if ([400, 404, 409].includes(status)) {
    if (/siswa|murid/i.test(text)) errors.studentId = text
    else if (/pengajar.*studio|studio|kapasitas/i.test(text)) errors.location = text
    else if (/pengajar|instrumen/i.test(text)) errors.teacherId = text
    else if (/durasi/i.test(text)) errors.durationMinutes = text
    else if (/waktu|interval/i.test(text)) errors.startTime = text
    else if (/visit|kunjungan/i.test(text)) errors.visitAddress = text
  }
  return { error: text, errors }
}

export async function createSingleSchedule(form, catalogs) {
  const errors = validateScheduleCreation(form, catalogs)
  if (Object.keys(errors).length) return { errors }
  const payload = scheduleCreationPayload(form, catalogs)
  let posted = false
  try {
    // Explicit primary UUID prevents a silent change of the displayed instrument.
    const latest = await getStudent(form.studentId)
    if (latest.primaryInstrumentId !== payload.instrumentId) return { errors: { studentId: 'Instrumen utama siswa berubah. Muat ulang pilihan dan pilih kembali siswa sebelum menyimpan.' } }
    const latestErrors = validateScheduleCreation(form, { ...catalogs, students: [latest] })
    if (Object.keys(latestErrors).length) return { errors: latestErrors }
    posted = true
    const data = responseData(await api.post('/schedules/with-enrollment', payload))
    if (!isApiUuid(data.schedule?.id) || !isApiUuid(data.enrollment?.id) || data.schedule.capacity !== payload.capacity || data.enrollment.scheduleId !== data.schedule.id || data.enrollment.studentId !== payload.studentId || data.derivedInstrumentId !== payload.instrumentId || data.schedule.instrumentId !== payload.instrumentId || Date.parse(data.schedule.startsAt) !== Date.parse(payload.startsAt) || Date.parse(data.schedule.endsAt) !== Date.parse(payload.endsAt)) return { uncertain: true, payload, error: 'Server menyatakan penyimpanan berhasil, tetapi respons belum sesuai kontrak. Periksa daftar jadwal; jangan mengulang POST sebelum hasilnya diperiksa.' }
    return { created: { scheduleId: data.schedule.id, enrollmentId: data.enrollment.id, date: form.date, startsAt: payload.startsAt, endsAt: payload.endsAt, studentId: payload.studentId, instrumentId: payload.instrumentId }, payload }
  } catch (error) { return { ...scheduleCreationError(error, posted), payload } }
}

// Read-only reconciliation. A matching existing session is shown for review,
// never asserted to be newly created and never followed by an automatic POST.
export async function inspectUncertainSchedule(payload) {
  const date = scheduleDate(payload.startsAt)
  const slots = await getSchedules({ from: `${date}T00:00:00+08:00`, to: `${date}T23:59:59.999+08:00`, teacherId: payload.teacherId, ...(payload.studioId ? { studioId: payload.studioId } : {}) })
  const matching = slots.filter((slot) => Date.parse(slot.startsAt) === Date.parse(payload.startsAt) && Date.parse(slot.endsAt) === Date.parse(payload.endsAt) && slot.instrumentId === payload.instrumentId && slot.locationType === (payload.locationType === 'VISIT' ? 'visit' : 'studio') && slot.studioId === payload.studioId && slot.status !== 'DIBATALKAN' && (payload.locationType !== 'VISIT' || slot.visitAddress === payload.visitAddress))
  // A valid teacher cannot have multiple active overlaps; bound defensive reads.
  for (const slot of matching.slice(0, 3)) {
    const detail = await getSchedule(slot.scheduleId)
    const enrollment = detail.enrollments.find((row) => row.studentId === payload.studentId && row.confirmationStatus !== 'DIBATALKAN')
    if (enrollment) return { found: { scheduleId: slot.scheduleId, enrollmentId: enrollment.enrollmentId, date } }
  }
  return { found: null, message: 'Belum ditemukan sesi yang sesuai. Ini belum membuktikan POST sebelumnya gagal. Periksa daftar sebelum memutuskan mencoba menyimpan kembali.' }
}
