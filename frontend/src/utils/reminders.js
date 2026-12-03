import { scheduleChanges, scheduleSnapshot } from './confirmations'
import { shiftDate } from './dates'

export const reminderRule = { timeZone: 'Asia/Makassar', daysBefore: 1, time: '12:00', offset: '+08:00' }
export const reminderStatuses = ['Terkirim', 'Terjadwal', 'Gagal']
export function operationalDate(value = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: reminderRule.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
}
export function reminderTime(date) {
  return new Date(`${shiftDate(date, -reminderRule.daysBefore)}T${reminderRule.time}:00${reminderRule.offset}`).toISOString()
}
export function meetingDate(schedule, now) {
  if (schedule.date) return schedule.date
  const today = operationalDate(now)
  const weekday = new Date(`${today}T12:00:00+08:00`).getUTCDay()
  let date = shiftDate(today, (Number(schedule.day) - weekday + 7) % 7)
  if (new Date(`${date}T${schedule.startTime}:00+08:00`) <= new Date(now)) date = shiftDate(date, 7)
  return date
}
export function synchronizeReminders(rows, { schedule, previous = null, students, teachers, now, eventId }) {
  if (previous && !Object.keys(scheduleChanges(previous, schedule)).length) return { reminders: rows, issue: null }
  const date = meetingDate(schedule, now), scheduledAt = reminderTime(date)
  const retained = rows.filter((row) => row.scheduleId !== schedule.id || row.status !== 'Terjadwal')
  if (new Date(scheduledAt) <= new Date(now)) return { reminders: retained, issue: { scheduleId: schedule.id, date, scheduledAt, reason: 'Waktu pengingat H-1 sudah terlewati; aturan susulan perlu ditentukan bersama backend.' } }
  const student = students.find((row) => row.id === schedule.studentId)
  const teacher = teachers.find((row) => row.id === schedule.teacherId)
  if (!student || !teacher) throw new Error('Penerima pengingat tidak ditemukan.')
  const snapshot = scheduleSnapshot({ ...schedule, date, student: student.name, teacher: teacher.name })
  const pair = [
    { recipientType: 'Orang tua', recipientName: `Orang tua ${student.name}`, destinationPhone: student.parentPhone },
    { recipientType: 'Pengajar', recipientName: teacher.name, destinationPhone: teacher.phone },
  ].map((recipient, index) => {
    const activeKey = `${schedule.id}:${date}:${recipient.recipientType}:${scheduledAt}`
    const existing = rows.find((row) => row.status === 'Terjadwal' && row.activeKey === activeKey)
    return { id: existing?.id || `${eventId}-${index}`, activeKey, occurrenceId: `${schedule.id}:${date}`,
      scheduleId: schedule.id, studentId: student.id, teacherId: teacher.id, studentName: student.name,
      type: 'Pengingat', ...recipient, lessonDate: date, startTime: schedule.startTime, endTime: schedule.endTime,
      scheduledAt, sentAt: null, lastAttemptAt: null, status: 'Terjadwal', createdAt: existing?.createdAt || now,
      scheduleSnapshot: { ...snapshot } }
  })
  return { reminders: [...retained, ...pair], issue: null }
}
export function reminderCounts(rows) {
  return Object.fromEntries(reminderStatuses.map((status) => [status, rows.filter((row) => row.status === status).length]))
}
export function filterReminders(rows, search, status, period, now = new Date()) {
  const today = operationalDate(now), query = search.trim().toLocaleLowerCase('id-ID')
  return rows.filter((row) => {
    const day = operationalDate(row.scheduledAt)
    const matchesPeriod = !period || (period === 'today' && day === today) || (period === 'tomorrow' && day === shiftDate(today, 1)) ||
      (period === 'week' && day >= today && day <= shiftDate(today, 6)) || (period === 'month' && day.slice(0, 7) === today.slice(0, 7))
    return matchesPeriod && (!status || row.status === status) && row.studentName.toLocaleLowerCase('id-ID').includes(query)
  }).sort((a, b) => {
    if ((a.status === 'Terjadwal') !== (b.status === 'Terjadwal')) return a.status === 'Terjadwal' ? -1 : 1
    return a.status === 'Terjadwal' ? a.scheduledAt.localeCompare(b.scheduledAt) : b.scheduledAt.localeCompare(a.scheduledAt)
  })
}
export function formatReminderTime(value) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: reminderRule.timeZone, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value)).replace(/\.(\d{2})$/, ':$1')
}
export function formatMeeting(row) {
  return `${new Intl.DateTimeFormat('id-ID', { timeZone: reminderRule.timeZone, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${row.lessonDate}T12:00:00+08:00`))}, ${row.startTime}–${row.endTime}`
}
