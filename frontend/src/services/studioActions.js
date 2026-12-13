import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { isApiUuid } from '@/services/guardians'
import { getRecurringSchedules } from '@/services/recurringSchedules'
import { scheduleFromApi } from '@/services/schedules'
import { studioApiError, studioFromApi } from '@/services/studios'

function requireStudioId(id) {
  if (!isApiUuid(id)) throw new Error('Identitas studio tidak valid. Muat ulang data.')
  return id
}

const studioPath = id => `/studios/${encodeURIComponent(requireStudioId(id))}`

function uncertainStudioAction() {
  return Object.assign(new Error('Hasil tindakan belum dapat dipastikan. Buka ulang Detail Studio untuk memeriksa status sebelum mencoba lagi.'), { uncertain: true })
}

export async function deleteStudio(id) {
  const response = await api.delete(studioPath(id))
  if (response.status !== 204) throw uncertainStudioAction()
}

export async function getStudioScheduleBlockers(id, { signal } = {}) {
  requireStudioId(id)
  // Query this studio's entire slot list so sessions already in progress also count.
  const [response, recurring] = await Promise.all([
    api.get('/schedules', { params: { studioId: id }, signal }),
    getRecurringSchedules({ signal }),
  ])
  const rows = responseData(response)
  if (!Array.isArray(rows)) throw new Error('Daftar sesi studio belum lengkap.')
  const slots = rows.map(row => scheduleFromApi(row))
  if (slots.some(slot => slot.studioId !== id || slot.locationType !== 'studio') || new Set(slots.map(slot => slot.scheduleId)).size !== slots.length) {
    throw new Error('Daftar sesi tidak sesuai dengan studio yang diperiksa.')
  }
  if (new Set(recurring.map(series => series.id)).size !== recurring.length ||
      recurring.some(series => typeof series.isActive !== 'boolean' || series.studioId !== null && !isApiUuid(series.studioId))) {
    throw new Error('Referensi jadwal berulang belum lengkap.')
  }
  const now = Date.now()
  return {
    activeSlots: slots.filter(slot => ['DIBUKA', 'DITUTUP'].includes(slot.status) && Date.parse(slot.endsAt) > now).length,
    // The API exposes a series flag independently of its generated concrete sessions.
    activeSeries: recurring.filter(series => series.studioId === id && series.isActive).length,
  }
}

export function studioScheduleCheckError() {
  return { error: 'Jadwal Studio dan jadwal berulang belum berhasil diperiksa. Periksa ulang sebelum menonaktifkan Studio.' }
}

export async function deactivateStudio(id) {
  let blockers
  try { blockers = await getStudioScheduleBlockers(id) }
  catch { return { checkFailed: true, ...studioScheduleCheckError() } }
  if (blockers.activeSlots || blockers.activeSeries) return { blockers }

  return { studio: await changeStudioActivity(id, false) }
}

export const reactivateStudio = id => changeStudioActivity(id, true)

async function changeStudioActivity(id, isActive) {
  const response = await api.patch(studioPath(id), { isActive })
  let studio
  try { studio = studioFromApi(responseData(response)) } catch { throw uncertainStudioAction() }
  if (studio.id !== id || studio.isActive !== isActive) throw uncertainStudioAction()
  return studio
}

export function studioActionError(error) {
  const status = error.response?.status
  if (status === 409) {
    const message = error.response.data?.message
    const detail = typeof message === 'string' && message ? message + '. ' : ''
    return { error: detail + 'Data dan penempatan Studio tetap tersimpan. Periksa jadwal terkait sebelum mengambil tindakan lain.' }
  }
  if (error.uncertain || status >= 500 || !status && (error.request || error.code)) {
    return { error: uncertainStudioAction().message, uncertain: true }
  }
  return studioApiError(error)
}
