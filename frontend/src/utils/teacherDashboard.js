import { schedulesOnDate } from './dashboard'
import { operationalDate } from './reminders'

export function teacherSchedules(schedules, teacherId, date = operationalDate()) {
  if (!teacherId) return []
  return schedulesOnDate(schedules.filter((row) => row.teacherId === teacherId), date)
}
export function teacherDateLabel(date, weekday = false) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Makassar', ...(weekday ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00+08:00`))
}
export function lessonLocation(row) {
  return row.locationType === 'visit' ? `Visit - ${row.visitAddress || 'Alamat belum tersedia'}` : `Studio ${row.studio || 'belum tersedia'}`
}
export function spokenTime(time) {
  const [hour, minute] = time.split(':').map(Number)
  const period = hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam'
  return `pukul ${hour}${minute ? ` lewat ${minute} menit` : ''} ${period}`
}
export function buildTeacherSummary(name, date, rows) {
  const intro = `Selamat datang, ${name}. Hari ini ${teacherDateLabel(date, true)}, Anda memiliki ${rows.length} sesi les.`
  if (!rows.length) return `${intro} Tidak ada jadwal les hari ini.`
  return `${intro} ${rows.map((row, index) => `Jadwal ${index + 1}, ${spokenTime(row.startTime)} sampai ${spokenTime(row.endTime)}, WITA, bersama ${row.student}, instrumen ${row.instrument}, bertempat di ${lessonLocation(row)}.${row.locationType === 'visit' && row.locationNotes ? ` Catatan lokasi: ${row.locationNotes}.` : ''}`).join(' ')}`
}
