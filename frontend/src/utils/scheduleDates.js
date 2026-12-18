export const scheduleTimeZone = 'Asia/Makassar'
const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone: scheduleTimeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: scheduleTimeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export function scheduleDate(value = new Date()) {
  const parts = dateParts.formatToParts(new Date(value))
  const part = (key) => parts.find((row) => row.type === key).value
  return `${part('year')}-${part('month')}-${part('day')}`
}
export const scheduleTime = (value) => clock.format(new Date(value))
export function validScheduleDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T12:00:00+08:00`)
  return Number.isFinite(parsed.getTime()) && scheduleDate(parsed) === value
}
export function shiftScheduleDate(value, days) {
  return scheduleDate(new Date(new Date(`${value}T12:00:00+08:00`).getTime() + days * 86400000))
}
export const scheduleWeekday = (value) => new Date(`${value}T12:00:00+08:00`).getUTCDay()
export function scheduleRange(anchor, mode = 'week') {
  if (!validScheduleDate(anchor)) throw new Error('Tanggal periode jadwal tidak valid.')
  const first = mode === 'week' ? shiftScheduleDate(anchor, -((scheduleWeekday(anchor) + 6) % 7)) : mode === 'upcoming' ? shiftScheduleDate(anchor, 1) : anchor
  const last = mode === 'day' ? first : shiftScheduleDate(first, 6)
  return { first, last, from: `${first}T00:00:00+08:00`, to: `${last}T23:59:59.999+08:00` }
}
export function scheduleDateForWeekday(anchor, weekday) {
  if (!validScheduleDate(anchor) || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new Error('Tanggal atau hari jadwal tidak valid.')
  return shiftScheduleDate(scheduleRange(anchor).first, (weekday + 6) % 7)
}
export const formatScheduleDate = (date) => new Intl.DateTimeFormat('id-ID', { timeZone: scheduleTimeZone, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${date}T12:00:00+08:00`))
export const formatScheduleTimestamp = (value) => new Intl.DateTimeFormat('id-ID', { timeZone: scheduleTimeZone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
export function scheduleCapacityInterval(slot) {
  const start = Math.floor(Date.parse(slot.startsAt) / 1800000) * 1800000
  return { date: scheduleDate(start), startTime: scheduleTime(start), endTime: scheduleTime(start + 1800000), endDate: scheduleDate(start + 1800000) }
}

export function affectedStudioScheduleIds(rows, changedSlots) {
  const windows = changedSlots.filter(slot => slot?.studioId && slot.locationType === 'studio')
    .map(slot => ({ studioId: slot.studioId, start: Date.parse(slot.startsAt), end: Date.parse(slot.endsAt) }))
  return new Set(rows.filter(row => {
    if (!row.studioId || row.locationType !== 'studio' || row.status === 'DIBATALKAN') return false
    // The capacity card starts at the preceding 30-minute boundary.
    const start = Math.floor(Date.parse(row.startsAt) / 1800000) * 1800000
    const end = Math.max(Date.parse(row.endsAt), start + 1800000)
    return windows.some(window => row.studioId === window.studioId && window.start < end && window.end > start)
  }).map(row => row.scheduleId))
}
