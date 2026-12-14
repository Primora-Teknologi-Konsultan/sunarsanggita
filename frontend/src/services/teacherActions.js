import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { isApiUuid } from '@/services/guardians'
import { scheduleFromApi } from '@/services/schedules'
import { teacherApiError, teacherFromApi } from '@/services/teachers'

function requireTeacherId(id) {
  if (!isApiUuid(id)) throw new Error('Identitas pengajar tidak valid. Muat ulang data.')
  return id
}

const teacherPath = id => `/teachers/${encodeURIComponent(requireTeacherId(id))}`

function uncertainTeacherAction() {
  return Object.assign(new Error('Hasil tindakan belum dapat dipastikan. Buka ulang Detail Pengajar untuk memeriksa status sebelum mencoba lagi.'), { uncertain: true })
}

export async function deleteTeacher(id) {
  const response = await api.delete(teacherPath(id))
  if (response.status !== 204) throw uncertainTeacherAction()
}

export async function getTeacherBlockingSchedules(id, { signal } = {}) {
  requireTeacherId(id)
  // This endpoint returns the full collection per teacher. A start-date filter
  // could omit active lessons that already started, including overnight lessons.
  const rows = responseData(await api.get('/schedules', { params: { teacherId: id }, signal }))
  if (!Array.isArray(rows)) throw new Error('Data jadwal belum lengkap.')
  const schedules = rows.map(row => scheduleFromApi(row))
  if (schedules.some(slot => slot.teacherId !== id) || new Set(schedules.map(slot => slot.scheduleId)).size !== schedules.length) {
    throw new Error('Data jadwal belum lengkap atau tidak sesuai dengan Pengajar.')
  }
  const now = Date.now()
  return schedules.filter(slot => ['DIBUKA', 'DITUTUP'].includes(slot.status) && Date.parse(slot.endsAt) > now)
}

export function teacherScheduleCheckError() {
  return { error: 'Jadwal aktif belum berhasil diperiksa. Periksa ulang jadwal sebelum menonaktifkan Pengajar.' }
}

export async function deactivateTeacher(id) {
  let blocking
  try {
    blocking = await getTeacherBlockingSchedules(id)
  } catch {
    // A failed preflight never sends PATCH, so a fresh check is safe.
    return { checkFailed: true, ...teacherScheduleCheckError() }
  }
  if (blocking.length) return { blocking }

  return { teacher: await changeTeacherActivity(id, false) }
}

export const reactivateTeacher = id => changeTeacherActivity(id, true)

async function changeTeacherActivity(id, isActive) {
  const response = await api.patch(teacherPath(id), { isActive })
  let teacher
  try { teacher = teacherFromApi(responseData(response)) } catch { throw uncertainTeacherAction() }
  if (teacher.id !== id || teacher.isActive !== isActive || teacher.userIsActive !== isActive) throw uncertainTeacherAction()
  return teacher
}

export function teacherActionError(error, action) {
  const status = error.response?.status
  if (action === 'delete' && status === 409) {
    const message = error.response.data?.message
    const detail = typeof message === 'string' && message ? message + '. ' : ''
    return { error: detail + 'Data dan akun Pengajar tetap tersimpan. Gunakan Nonaktifkan secara terpisah jika diperlukan.' }
  }
  if (error.uncertain || status >= 500 || !status && (error.request || error.code)) {
    return { error: uncertainTeacherAction().message, uncertain: true }
  }
  return teacherApiError(error)
}
