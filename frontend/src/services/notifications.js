import { api } from '@/services/api'
import { isApiUuid } from '@/services/guardians'
import { scheduleRange } from '@/utils/scheduleDates'

export const notificationStatusLabels = { TERJADWAL: 'Terjadwal', DIPROSES: 'Diproses', TERKIRIM: 'Terkirim', GAGAL: 'Gagal' }
export const dashboardNotificationTypes = ['KONFIRMASI', 'PERUBAHAN_JADWAL', 'PENGINGAT']
const time = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
export function readNotificationResponse(response) {
  const { success, data, meta } = response.data || {}
  const summary = meta?.summary
  if (success !== true || !Array.isArray(data) || data.length > 100 || !summary || Object.keys(notificationStatusLabels).some(key => !Number.isSafeInteger(summary[key]) || summary[key] < 0)) throw new Error('Ringkasan pemberitahuan belum dapat dibaca.')
  const total = Object.values(summary).reduce((sum, count) => sum + count, 0)
  if (!Number.isSafeInteger(total) || total < data.length) throw new Error('Jumlah pemberitahuan belum konsisten.')
  return { data, summary: Object.fromEntries(Object.keys(notificationStatusLabels).map(key => [key, summary[key]])), total }
}
export async function getDashboardNotifications(type, date, options = {}) {
  if (!dashboardNotificationTypes.includes(type)) throw new Error('Jenis pemberitahuan tidak valid.')
  const { from, to } = scheduleRange(date, 'day')
  const response = await api.get('/notifications', { signal: options.signal, params: { type, from, to } })
  const { data, summary, total } = readNotificationResponse(response)
  const items = data.map(row => {
    if (!isApiUuid(row.id) || row.type !== type || !Object.hasOwn(notificationStatusLabels, row.status) || !['WALI', 'SISWA', 'PENGAJAR'].includes(row.recipient) || !time(row.scheduledAt) || !time(row.createdAt) || row.sentAt != null && !time(row.sentAt) || Date.parse(row.scheduledAt) < Date.parse(from) || Date.parse(row.scheduledAt) > Date.parse(to)) throw new Error('Data pemberitahuan belum sesuai periode yang dipilih.')
    const student = row.enrollment?.student
    const studentName = typeof student?.name === 'string' ? student.name : ''
    const guardianName = typeof student?.guardian?.name === 'string' ? student.guardian.name : ''
    const teacherName = row.schedule?.teacher?.user?.name
    const recipient = row.recipient === 'WALI' ? guardianName ? `wali ${guardianName}` : studentName ? `wali siswa ${studentName}` : 'wali siswa' : row.recipient === 'SISWA' ? studentName ? `siswa ${studentName}` : 'siswa' : typeof teacherName === 'string' ? `pengajar ${teacherName}` : studentName ? `pengajar (siswa ${studentName})` : 'pengajar'
    // Allowlist only: never retain phone numbers, message bodies or credentials.
    return { id: row.id, type, recipient, scheduledAt: row.scheduledAt, createdAt: row.createdAt, sentAt: row.sentAt || null, status: notificationStatusLabels[row.status] }
  })
  if (new Set(items.map(row => row.id)).size !== items.length) throw new Error('Data pemberitahuan berulang pada respons.')
  return { type, date, summary: Object.fromEntries(Object.keys(notificationStatusLabels).map(key => [key, summary[key]])), total, items, truncated: total > items.length }
}
