import { api } from '@/services/api'
import { responseData, getInstruments } from '@/services/catalogs'
import { createScheduleReader, SCHEDULE_READ_LIMITS } from '@/services/scheduleReader'
import { scheduleFromApi, scheduleApiError } from '@/services/schedules'
import { getDashboardNotifications } from '@/services/notifications'
import { scheduleRange, shiftScheduleDate } from '@/utils/scheduleDates'
import { activeDashboardSlots, dashboardDayRows } from '@/utils/dashboardApi'

export const DASHBOARD_DETAIL_LIMIT = SCHEDULE_READ_LIMITS.details
export async function getUpcomingDashboardSchedules(today, options = {}) {
  const from = `${shiftScheduleDate(today, 1)}T00:00:00+08:00`
  // The server accepts from without to; do not impose a seven-day horizon.
  const data = responseData(await api.get('/schedules', { signal: options.signal, params: { from } }))
  if (!Array.isArray(data)) throw new Error('Daftar jadwal mendatang belum dapat dibaca.')
  const slots = data.map(row => scheduleFromApi(row))
  if (new Set(slots.map(row => row.scheduleId)).size !== slots.length || slots.some(row => Date.parse(row.startsAt) < Date.parse(from))) throw new Error('Periode jadwal mendatang belum sesuai.')
  return activeDashboardSlots(slots)
}
export function createDashboardReader() {
  const reader = createScheduleReader()
  return {
    metadata: (range, options) => reader.metadata(range, options),
    upcoming: (today, options) => reader.resource(`dashboard:upcoming:${today}`, request => getUpcomingDashboardSchedules(today, request), options),
    instruments: options => reader.resource('dashboard:instruments', getInstruments, options),
    notifications: (type, date, options) => reader.resource(`dashboard:notifications:${type}:${date}`, request => getDashboardNotifications(type, date, request), options),
    capacity: (date, startTime, options) => reader.capacity(date, startTime, options),
    async day(date, options = {}) {
      const slots = activeDashboardSlots(await reader.metadata(scheduleRange(date, 'day'), options))
      const results = await Promise.all(slots.slice(0, DASHBOARD_DETAIL_LIMIT).map(async slot => {
        try {
          const detail = await reader.detail(slot.scheduleId, options)
          if (detail.date !== date || detail.status === 'DIBATALKAN' || detail.updatedAt !== slot.updatedAt) throw new Error('Jadwal berubah. Muat ulang untuk memastikan jumlah siswa.')
          return detail
        } catch (error) {
          if (options.signal?.aborted || [401, 403].includes(error.response?.status)) throw error
          return null
        }
      }))
      const details = results.filter(Boolean)
      const failed = results.length - details.length
      const limited = Math.max(0, slots.length - DASHBOARD_DETAIL_LIMIT)
      const complete = !failed && !limited
      const rows = dashboardDayRows(details, date)
      return { date, slots, details, rows, complete, failed, limited, students: complete ? new Set(rows.filter(row => row.studentId).map(row => row.studentId)).size : null }
    },
    clear: () => reader.clear(),
  }
}
export const dashboardApiError = error => error.response?.status === 403 ? { error: 'Anda tidak memiliki izin untuk membaca informasi ini.' } : scheduleApiError(error)
