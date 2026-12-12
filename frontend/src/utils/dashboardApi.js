import { formatScheduleDate, scheduleCapacityInterval, scheduleRange, validScheduleDate } from '@/utils/scheduleDates'
import { enrollmentRows } from '@/services/schedules'

export const dashboardDate = (date, options = {}) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Makassar', ...options }).format(new Date(`${date}T12:00:00+08:00`))
export function dashboardMonthRange(month) {
  if (!validScheduleDate(`${month}-01`)) throw new Error('Bulan kalender tidak valid.')
  const [year, number] = month.split('-').map(Number)
  const last = `${month}-${new Date(Date.UTC(year, number, 0)).getUTCDate()}`
  return { ...scheduleRange(`${month}-01`, 'day'), to: `${last}T23:59:59.999+08:00`, last }
}
export function shiftDashboardMonth(month, delta) {
  const [year, number] = month.split('-').map(Number)
  const moved = new Date(Date.UTC(year, number - 1 + delta, 1))
  return `${moved.getUTCFullYear()}-${String(moved.getUTCMonth() + 1).padStart(2, '0')}`
}
export const activeDashboardSlots = slots => slots.filter(slot => slot.status !== 'DIBATALKAN')
export const currentDashboardInterval = (now = new Date()) => scheduleCapacityInterval({ startsAt: new Date(now).toISOString() }).startTime
export const dashboardIntervals = Array.from({ length: 48 }, (_, index) => `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`)
export function dashboardDayRows(details, date) {
  return activeDashboardSlots(details).filter(slot => slot.date === date).flatMap(slot => enrollmentRows({ ...slot, enrollments: slot.enrollments.filter(row => row.confirmationStatus !== 'DIBATALKAN') }))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.scheduleId.localeCompare(b.scheduleId) || a.id.localeCompare(b.id))
}
export function dashboardCapacityRows(data) {
  return data.studios.map(row => ({ id: row.studioId, name: row.name, used: row.used, capacity: row.capacity, remaining: row.remaining, status: row.used > row.capacity ? 'Melebihi kapasitas' : row.isFull || row.used === row.capacity ? 'Penuh' : row.used / row.capacity >= .8 ? 'Mendekati penuh' : 'Tersedia' }))
}
export function dashboardUrgentItems(requests, capacity, today) {
  const labels = ['konfirmasi jadwal', 'pemberitahuan perubahan jadwal', 'pengingat']
  const paths = ['konfirmasi-jadwal', 'konfirmasi-jadwal', 'pengingat']
  const items = requests.flatMap((request, index) => request.status === 'success' && request.data.summary.GAGAL > 0 ? [{
    id: `notification-${index}`, tone: 'danger', title: `${request.data.summary.GAGAL} ${labels[index]} gagal dikirim`,
    description: `Berdasarkan waktu pemberitahuan dijadwalkan pada ${formatScheduleDate(today)} WITA.`,
    to: `/admin/${paths[index]}?status=Gagal`,
  }] : [])
  if (capacity.status === 'success') items.push(...dashboardCapacityRows(capacity.data).filter(row => row.used / row.capacity >= .8 || row.status === 'Penuh').sort((a, b) => b.used / b.capacity - a.used / a.capacity).map(row => ({
    id: `capacity-${row.id}:${capacity.data.startTime}`, tone: row.used >= row.capacity ? 'danger' : 'warning',
    title: `${row.name} ${row.used >= row.capacity ? 'sudah penuh' : 'mendekati kapasitas'}`,
    description: `${row.used} dari ${row.capacity} tempat terisi pada ${capacity.data.startTime}–${capacity.data.endTime} WITA.`,
    to: `/admin/jadwal-les?date=${today}&studio=${encodeURIComponent(row.id)}`,
  })))
  return items
}
