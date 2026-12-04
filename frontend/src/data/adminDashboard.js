import { dateKey, shiftDate } from '@/utils/dates'
import { studentIdByName } from '@/data/students'
import { teacherIdByName } from '@/data/teachers'
import { studioByName } from '@/data/studios'

// Tanggal relatif membuat demo Hari Ini/Besok tetap berguna saat project dibuka.
export function createDashboardData(today = dateKey()) {
  const tomorrow = shiftDate(today, 1)
  return {
    statistics: [
      { id: 'today', value: 12, label: 'Jadwal Hari Ini', tone: 'green', to: '/admin/jadwal-les' },
      { id: 'upcoming', value: 3, label: 'Jadwal Mendatang', tone: 'orange', to: '/admin/jadwal-les' },
      { id: 'students', value: 12, label: 'Total Murid Hari Ini', tone: 'blue', to: '/admin/data-siswa' },
    ],
    schedules: [
      { id: 1, date: today, time: '08:00–08:30', student: 'Raisa Putri', teacher: 'Ayu', location: 'Visit – Jl Mawar No 12', instrument: 'Piano' },
      { id: 2, date: today, time: '08:30–09:00', student: 'Alvaro', teacher: 'Wira', location: 'Senja', instrument: 'Gitar' },
      { id: 3, date: today, time: '09:00', student: 'Zivana', teacher: 'Bayu', location: 'Neon', instrument: 'Drum' },
      { id: 4, date: today, time: '14:00', student: 'Renita', teacher: 'Zaki', location: 'Melodi', instrument: 'Keyboard' },
      { id: 5, date: tomorrow, time: '08:00–08:30', student: 'Sagara', teacher: 'Ayu', location: 'Neon', instrument: 'Piano' },
      { id: 6, date: tomorrow, time: '10:00', student: 'Rani', teacher: 'Wira', location: 'Senja', instrument: 'Vocal' },
      { id: 7, date: shiftDate(today, 3), time: '14:00', student: 'Raisa Putri', teacher: 'Ayu', location: 'Monokrom', instrument: 'Piano' },
    ].map((row) => ({ ...row, studentId: studentIdByName(row.student), teacherId: teacherIdByName(row.teacher), studioId: studioByName(row.location)?.id || null })),
    urgent: [
      { id: 'capacity', title: 'Studio Neon mendekati kapasitas', description: '5 dari 6 kuota terisi pada slot 08:00–09:00', tone: 'warning', to: '/admin/data-studio' },
      { id: 'confirmation', title: '1 Konfirmasi jadwal gagal dikirim', description: 'Pemberitahuan perubahan jadwal belum berhasil terkirim.', tone: 'info', to: '/admin/konfirmasi-jadwal' },
    ],
    reminders: [
      { id: 1, recipient: 'orang tua Sagara', date: today, time: '12:00', status: 'Terkirim' },
      { id: 2, recipient: 'pengajar Ayu', date: today, time: '12:00', status: 'Terkirim' },
      { id: 3, recipient: 'orang tua Rani', date: tomorrow, time: '12:00', status: 'Terjadwal' },
    ],
    studioSlot: '08:00–09:00',
    studios: [
      { name: 'Neon', used: 5, capacity: 6 },
      { name: 'Melodi', used: 3, capacity: 6 },
      { name: 'Senja', used: 2, capacity: 6 },
      { name: 'Monokrom', used: 1, capacity: 6 },
    ].map((row) => ({ ...row, studioId: studioByName(row.name).id, capacity: studioByName(row.name).maxCapacity })),
  }
}

export const instruments = ['Semua', 'Drum', 'Gitar', 'Keyboard', 'Piano', 'Vocal']

export function filterSchedules(schedules, date, instrument) {
  return schedules.filter((item) => item.date === date && (instrument === 'Semua' || item.instrument === instrument))
}
