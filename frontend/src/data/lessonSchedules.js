import { createDashboardData } from '@/data/adminDashboard'
import { dateKey, parseDate, shiftDate } from '@/utils/dates'
import { studentIdByName } from '@/data/students'
import { teacherIdByName } from '@/data/teachers'
import { instrumentNames, scheduleLocationNames } from '@/data/musicCatalog'
import { studioByName } from '@/data/studios'

export const weekdays = [
  { value: 1, label: 'Senin' }, { value: 2, label: 'Selasa' },
  { value: 3, label: 'Rabu' }, { value: 4, label: 'Kamis' },
  { value: 5, label: 'Jumat' }, { value: 6, label: 'Sabtu' }, { value: 0, label: 'Minggu' },
]
export const studioOptions = scheduleLocationNames
export const instrumentOptions = instrumentNames
export const scheduleStatistics = [
  { id: 'total', value: 50, label: 'Total Jadwal', tone: 'indigo' },
  { id: 'today', value: 12, label: 'Jadwal Hari Ini', tone: 'green' },
  { id: 'upcoming', value: 3, label: 'Jadwal Mendatang', tone: 'orange' },
  { id: 'visit', value: 2, label: 'Jadwal Visit', tone: 'blue' },
]

// Simulasi minggu berjalan, bukan kontrak API atau perhitungan kapasitas backend.
const examples = [
  { student: 'Sagara Kavi Navara', instrument: 'Gitar', teacher: 'Ayu', studio: 'Neon', startTime: '08:00', endTime: '09:00', used: 5 },
  { student: 'Rani Diva', instrument: 'Piano', teacher: 'Budi', studio: null, visitAddress: 'Jl. Melati No.12', startTime: '09:00', endTime: '10:00' },
  { student: 'Dimas Pratama', instrument: 'Drum', teacher: 'Lina', studio: 'Senja', startTime: '10:00', endTime: '11:00', used: 6 },
  { student: 'Nadira Putri', instrument: 'Vocal', teacher: 'Budi', studio: 'Melodi', startTime: '11:00', endTime: '12:00', used: 3 },
  { student: 'Mahesa Andi', instrument: 'Keyboard', teacher: 'Ayu', studio: 'Neon', startTime: '12:00', endTime: '13:00', used: 4 },
  { student: 'Maria', instrument: 'Gitar', teacher: 'Wanri', studio: 'Monokrom', startTime: '13:00', endTime: '14:00', used: 4 },
]

export function createLessonScheduleData(today = dateKey()) {
  const dashboard = createDashboardData(today)
  const currentDay = parseDate(today).getUTCDay()
  const monday = shiftDate(today, -((currentDay + 6) % 7))
  const schedules = []
  const slots = new Map()

  function addSchedule(row, date, id) {
    const { used = 2, ...fields } = row
    const locationType = row.studio ? 'studio' : 'visit'
    const studio = studioByName(row.studio)
    const slotId = locationType === 'studio' ? `${date}/${row.studio}/${row.startTime}/${row.endTime}` : null
    if (slotId && !slots.has(slotId)) {
      slots.set(slotId, { id: slotId, date, studio: row.studio, studioId: studio.id, startTime: row.startTime, endTime: row.endTime, used, maximum: studio.maxCapacity })
    }
    schedules.push({ ...fields, id, studioId: studio?.id || null, studentId: studentIdByName(row.student), teacherId: teacherIdByName(row.teacher), date, day: parseDate(date).getUTCDay(), locationType, visitAddress: row.visitAddress || null, slotId })
  }

  for (let offset = 0; offset < 7; offset++) {
    const date = shiftDate(monday, offset)
    examples.forEach((row, index) => addSchedule(row, date, `example-${date}-${index + 1}`))
    // Gunakan kembali siswa, pengajar, lokasi, dan tanggal sampel dashboard.
    const sharedRows = dashboard.schedules.filter((row) => row.date === date)
    sharedRows.forEach((row) => {
      const [startTime, providedEnd] = row.time.split('–')
      const endTime = providedEnd || `${String(Number(startTime.slice(0, 2)) + 1).padStart(2, '0')}:${startTime.slice(3)}`
      const isVisit = row.location.startsWith('Visit')
      addSchedule({ student: row.student, teacher: row.teacher, instrument: row.instrument, studio: isVisit ? null : row.location,
        visitAddress: isVisit ? row.location.replace(/^Visit\s*[–-]\s*/, '') : null, startTime, endTime }, date, `dashboard-${row.id}`)
    })
    // Lengkapi menjadi 12 baris per hari agar pagination dapat diuji di semua hari.
    for (let index = sharedRows.length; index < 6; index++) {
      const row = examples[index]
      addSchedule({ ...row, startTime: `${14 + index}:00`, endTime: `${15 + index}:00` }, date, `extra-${date}-${index + 1}`)
    }
  }
  return {
    schedules,
    capacitySlots: [...slots.values()],
    teachers: [...new Set(schedules.map((row) => row.teacher))].sort((a, b) => a.localeCompare(b, 'id')),
  }
}
