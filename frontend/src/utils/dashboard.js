import { shiftDate } from './dates'
import { slotUsage } from './slotCapacity'

export function schedulesOnDate(schedules, date) {
  const day = new Date(`${date}T12:00:00+08:00`).getUTCDay()
  return schedules.filter((row) => row.date ? row.date === date : Number(row.day) === day)
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id))
}
export function dashboardStatistics(schedules, today) {
  const current = schedulesOnDate(schedules, today)
  const upcoming = schedules.filter((row) => row.date && row.date > today).length +
    Array.from({ length: 7 }, (_, i) => schedulesOnDate(schedules.filter((row) => !row.date), shiftDate(today, i + 1)).length).reduce((a, b) => a + b, 0)
  return [
    { id: 'today', label: 'Jadwal Hari Ini', value: current.length, tone: 'green', to: `/admin/jadwal-les?date=${today}` },
    { id: 'upcoming', label: 'Jadwal Mendatang', value: upcoming, tone: 'orange', to: '/admin/jadwal-les?period=upcoming' },
    { id: 'students', label: 'Total Murid Hari Ini', value: new Set(current.map((row) => row.studentId)).size, tone: 'blue', to: `/admin/jadwal-les?date=${today}` },
  ]
}
export function dashboardSlots(data, date) {
  const intervals = [...data.capacitySlots.filter((row) => row.date === date), ...schedulesOnDate(data.schedules, date)]
  return [...new Set(intervals.map((row) => `${row.startTime}–${row.endTime}`))].sort()
}
export function studioCapacity(data, studios, date, slot) {
  const [startTime, endTime] = slot.split('–')
  return studios.map((studio) => {
    const used = startTime && endTime ? slotUsage(data.capacitySlots, { date, studioId: studio.id, startTime, endTime }) : 0
    const capacity = studio.maxCapacity
    return { ...studio, used, capacity, status: used > capacity ? 'Melebihi kapasitas' : used === capacity ? 'Penuh' : used / capacity >= .8 ? 'Mendekati penuh' : 'Tersedia' }
  })
}
export function dashboardUrgent(data, studios, confirmations, reminders, today) {
  const items = []
  for (const [rows, label, path] of [[confirmations, 'konfirmasi jadwal', 'konfirmasi-jadwal'], [reminders, 'pengingat', 'pengingat']]) {
    const failed = rows.filter((row) => row.status === 'Gagal').length
    if (failed) items.push({ id: path, title: `${failed} ${label} gagal dikirim`, description: path === 'pengingat' ? 'Periksa status pengiriman pada halaman Pengingat.' : 'Terdapat pemberitahuan jadwal yang belum berhasil dikirim.', tone: 'info', to: `/admin/${path}?status=Gagal` })
  }
  const capacityItems = dashboardSlots(data, today).flatMap((slot) => studioCapacity(data, studios, today, slot).filter((row) => row.used / row.capacity >= .8).map((studio) => ({
    id: `${studio.id}:${slot}`, title: `Studio ${studio.name} ${studio.used >= studio.capacity ? 'sudah penuh' : 'mendekati kapasitas'}`,
    description: `${studio.used} dari ${studio.capacity} kuota terisi pada slot ${slot}.`, tone: studio.used >= studio.capacity ? 'danger' : 'warning', to: `/admin/jadwal-les?date=${today}&studio=${encodeURIComponent(studio.name)}`,
  }))).sort((a, b) => Number(b.tone === 'danger') - Number(a.tone === 'danger'))
  return [...items, ...capacityItems]
}
export function recentReminders(rows) {
  const activity = (row) => row.sentAt || row.lastAttemptAt || row.createdAt
  return [...rows].sort((a, b) => activity(b).localeCompare(activity(a))).slice(0, 3)
}
