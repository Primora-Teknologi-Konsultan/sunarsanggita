import { scheduleTimeZone } from '@/utils/scheduleDates'

// Presentation only: request dates and WITA boundaries are unchanged.
export function formatSchedulePeriod(first, last) {
  const format = new Intl.DateTimeFormat('id-ID', { timeZone: scheduleTimeZone, day: 'numeric', month: 'long', year: 'numeric' })
  return format.formatRange(new Date(`${first}T12:00:00+08:00`), new Date(`${last}T12:00:00+08:00`))
}
