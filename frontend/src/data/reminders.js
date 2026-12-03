import { operationalDate, reminderTime, synchronizeReminders } from '@/utils/reminders'
import { shiftDate } from '@/utils/dates'

// Pertemuan contoh relatif terhadap hari operasional, tanpa mengubah jadwal master.
export function createDummyReminders(data, students, teachers, now = new Date().toISOString()) {
  const today = operationalDate(now)
  return [-1, 0, 1, 3, 8, 15].flatMap((offset, index) => {
    const date = shiftDate(today, offset + 1)
    const schedule = { ...data.schedules[index], date, day: new Date(`${date}T12:00:00+08:00`).getUTCDay() }
    const scheduledAt = reminderTime(date)
    const seedTime = new Date(new Date(scheduledAt).getTime() - 86400000).toISOString()
    const pair = synchronizeReminders([], { schedule, students, teachers, now: seedTime, eventId: `dummy-reminder-${index}` }).reminders
    return pair.map((row, recipient) => {
      const past = new Date(scheduledAt) <= new Date(now)
      const status = past ? (index === 0 && recipient === 0 ? 'Gagal' : 'Terkirim') : 'Terjadwal'
      const attemptedAt = new Date(Math.min(new Date(now).getTime(), new Date(scheduledAt).getTime() + 30000)).toISOString()
      return { ...row, status, sentAt: status === 'Terkirim' ? attemptedAt : null, lastAttemptAt: past ? attemptedAt : null }
    })
  })
}
