import { api } from '@/services/api'
import { notificationStatusLabels, readNotificationResponse } from '@/services/notifications'
import { getTeachers } from '@/services/teachers'
import { isApiUuid } from '@/services/guardians'
import { scheduleDate, scheduleRange, validScheduleDate } from '@/utils/scheduleDates'
import { scheduleStatusLabels } from '@/services/schedules'

export const confirmationTypes = { KONFIRMASI: 'Jadwal Baru', PERUBAHAN_JADWAL: 'Perubahan Jadwal' }
export const notificationChannels = { WHATSAPP: 'WhatsApp', IN_APP: 'Internal', EMAIL: 'Email' }
export const recipientLabels = { WALI: 'Wali', SISWA: 'Siswa', PENGAJAR: 'Pengajar' }
const answerLabels = { MENUNGGU: 'Menunggu jawaban', DIKONFIRMASI: 'Dikonfirmasi', DIBATALKAN: 'Pendaftaran dibatalkan' }
const text = value => typeof value === 'string' ? value : ''
const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value))

export function notificationHistoryQuery(filters = {}, types = confirmationTypes) {
  const { type = '', status = '', recipient = '', first = '', last = '' } = filters
  const search = (filters.search || '').trim()
  if (type && !Object.hasOwn(types, type) || status && !Object.hasOwn(notificationStatusLabels, status) || recipient && !['WALI', 'PENGAJAR'].includes(recipient)) throw new Error('Periksa kembali pilihan filter.')
  if (search.length > 100) throw new Error('Pencarian maksimal 100 karakter.')
  if (Boolean(first) !== Boolean(last)) throw new Error('Lengkapi tanggal awal dan akhir.')
  if (first && (!validScheduleDate(first) || !validScheduleDate(last) || last < first)) throw new Error('Periksa tanggal awal dan akhir.')
  return {
    types: type ? [type] : Object.keys(types),
    params: { ...(status && { status }), ...(recipient && { recipient }), ...(search && { search }), ...(first && { from: scheduleRange(first, 'day').from, to: scheduleRange(last, 'day').to }) },
  }
}

export function confirmationQuery(filters = {}) { return notificationHistoryQuery(filters) }

export function confirmationFromApi(row, type, teacherNames = new Map()) {
  if (!isApiUuid(row?.id) || !isApiUuid(row.scheduleId) || row.type !== type || !Object.hasOwn(notificationStatusLabels, row.status) ||
      !Object.hasOwn(recipientLabels, row.recipient) || !Object.hasOwn(notificationChannels, row.channel) ||
      !timestamp(row.scheduledAt) || !timestamp(row.createdAt) || row.sentAt != null && !timestamp(row.sentAt)) throw new Error('Data pemberitahuan belum dapat dibaca. Silakan muat ulang.')
  const slot = row.schedule
  if (slot && (slot.id !== row.scheduleId || !timestamp(slot.startsAt) || !timestamp(slot.endsAt) || !Object.hasOwn(scheduleStatusLabels, slot.status))) throw new Error('Informasi jadwal belum dapat dibaca. Silakan muat ulang.')
  const teacher = text(slot?.teacher?.user?.name) || teacherNames.get(slot?.teacherId || slot?.teacher?.id) ||
    (slot?.teacher?.teacherCode ? 'Pengajar ' + slot.teacher.teacherCode : '')
  const student = text(row.enrollment?.student?.name)
  const recipientName = row.recipient === 'WALI' ? text(row.enrollment?.student?.guardian?.name) : row.recipient === 'SISWA' ? student : teacher
  // Allowlist: do not retain message bodies, phone numbers, provider errors or credentials.
  return {
    id: row.id, scheduleId: row.scheduleId, type: row.type, status: row.status, channel: row.channel,
    student, recipient: row.recipient, recipientName, teacherId: slot?.teacherId || slot?.teacher?.id || null,
    teacherNameKnown: Boolean(text(slot?.teacher?.user?.name) || teacherNames.has(slot?.teacherId || slot?.teacher?.id)), answer: answerLabels[row.enrollment?.confirmationStatus] || '',
    scheduledAt: row.scheduledAt, sentAt: row.sentAt || null,
    schedule: slot ? {
      date: scheduleDate(slot.startsAt), startsAt: slot.startsAt, endsAt: slot.endsAt, teacher,
      instrument: text(slot.instrument?.name), status: scheduleStatusLabels[slot.status],
      location: slot.locationType === 'VISIT' ? ['Visit', text(slot.visitAddress)].filter(Boolean).join(' — ') : text(slot.studio?.name),
    } : null,
  }
}

export function getConfirmationNotifications(filters, options) { return getNotificationHistory(filters, options) }

export async function getNotificationHistory(filters, { reader, signal, fresh = false } = {}, typeLabels = confirmationTypes) {
  const { types, params } = notificationHistoryQuery(filters, typeLabels)
  const batches = await Promise.all(types.map(type => reader.resource('confirmation:' + JSON.stringify({ ...params, type }), async options => {
    const response = readNotificationResponse(await api.get('/notifications', { ...options, params: { ...params, type } }))
    const matching = params.status ? response.summary[params.status] : response.total
    if (response.data.length > matching) throw new Error('Jumlah pemberitahuan belum sesuai. Silakan muat ulang.')
    return { ...response, data: response.data.map(row => confirmationFromApi(row, type)), type, matching }
  }, { signal, fresh })))
  let names = new Map(), namesIncomplete = false
  if (batches.some(batch => batch.data.some(row => row.teacherId && !row.teacherNameKnown))) {
    try {
      const teachers = await reader.resource('confirmation-teacher-names', async options => (await getTeachers(options)).map(({ id, name }) => ({ id, name })), { signal, fresh })
      names = new Map(teachers.map(row => [row.id, row.name]))
      namesIncomplete = batches.some(batch => batch.data.some(row => row.teacherId && !row.teacherNameKnown && !names.has(row.teacherId)))
    } catch (error) {
      if (signal?.aborted || error.response?.status === 401) throw error
      namesIncomplete = true
    }
  }
  const summary = Object.fromEntries(Object.keys(notificationStatusLabels).map(status => [status, batches.reduce((total, batch) => total + batch.summary[status], 0)]))
  if (Object.values(summary).some(count => !Number.isSafeInteger(count))) throw new Error('Jumlah pemberitahuan belum dapat dibaca.')
  const rows = batches.flatMap(batch => batch.data.map(row => {
    if (params.status && row.status !== params.status || params.recipient && row.recipient !== params.recipient ||
        params.from && Date.parse(row.scheduledAt) < Date.parse(params.from) || params.to && Date.parse(row.scheduledAt) > Date.parse(params.to)) throw new Error('Data pemberitahuan tidak sesuai pilihan filter.')
    const teacher = names.get(row.teacherId)
    return teacher ? { ...row, teacherNameKnown: true, recipientName: row.recipient === 'PENGAJAR' ? teacher : row.recipientName, schedule: row.schedule ? { ...row.schedule, teacher } : null } : row
  })).sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt) || a.id.localeCompare(b.id))
  if (new Set(rows.map(row => row.id)).size !== rows.length) throw new Error('Data pemberitahuan berulang. Silakan muat ulang.')
  const matching = batches.reduce((total, batch) => total + batch.matching, 0)
  return { rows, summary, matching, truncated: matching > rows.length, namesIncomplete }
}

export function confirmationApiError(error) {
  const status = error.response?.status
  return { error: status === 401 ? 'Sesi berakhir. Silakan masuk kembali.' : status === 403 ? 'Anda tidak memiliki izin melihat pemberitahuan.' :
    status === 400 ? 'Periksa kembali pilihan filter.' : status === 429 ? 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.' :
    status >= 500 ? 'Pemberitahuan belum dapat dimuat. Silakan coba lagi.' : error.request || error.code ? 'Periksa koneksi Anda dan coba lagi.' : error.message || 'Pemberitahuan belum dapat dimuat.' }
}
