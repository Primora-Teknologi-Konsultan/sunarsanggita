import { getNotificationHistory } from '@/services/scheduleConfirmations'
import { scheduleDate, shiftScheduleDate, validScheduleDate } from '@/utils/scheduleDates'

export const reminderPeriods = {
  '': 'Semua Periode', today: 'Hari Ini', tomorrow: 'Besok',
  week: '7 Hari ke Depan', lastWeek: '7 Hari Terakhir', month: 'Bulan Ini', custom: 'Pilih Tanggal',
}

// Only filter boundaries are calculated here; scheduledAt always comes from the API.
export function notificationPeriodDates(filters = {}, today = scheduleDate()) {
  const { period = '' } = filters
  if (!Object.hasOwn(reminderPeriods, period) || !validScheduleDate(today)) throw new Error('Pilih periode pengingat yang valid.')
  let first = '', last = ''
  if (period === 'today') first = last = today
  if (period === 'tomorrow') first = last = shiftScheduleDate(today, 1)
  if (period === 'week') { first = today; last = shiftScheduleDate(today, 6) }
  if (period === 'lastWeek') { first = shiftScheduleDate(today, -6); last = today }
  if (period === 'month') {
    const [year, month] = today.split('-').map(Number)
    first = today.slice(0, 7) + '-01'
    last = today.slice(0, 7) + '-' + String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, '0')
  }
  if (period === 'custom') { first = filters.first || ''; last = filters.last || '' }
  if (period === 'custom' && (!first || !last)) throw new Error('Lengkapi tanggal awal dan akhir.')
  return { first, last }
}

export function reminderFilters(filters = {}, today = scheduleDate()) {
  const { status = '', recipient = '', search = '' } = filters
  return { type: 'PENGINGAT', status, recipient, search, ...notificationPeriodDates(filters, today) }
}

export function getReminderNotifications(filters = {}, options) {
  return getNotificationHistory(reminderFilters(filters, filters.today || scheduleDate()), options, { PENGINGAT: 'Pengingat' })
}
