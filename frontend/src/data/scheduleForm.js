import { initialStudents } from '@/data/students'
import { initialTeachers } from '@/data/teachers'
import { initialStudios } from '@/data/studios'

// Jam sementara untuk demo, bukan ketentuan operasional final.
export const scheduleTimeOptions = Array.from({ length: 25 }, (_, index) => {
  const minutes = 8 * 60 + index * 30
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
})

export function createScheduleFormOptions(schedules, studentRecords = initialStudents, teacherRecords = initialTeachers, studioRecords = initialStudios) {
  const students = studentRecords.map((student) => ({ value: student.id, label: student.name, instrument: student.instrument }))
    .sort((a, b) => a.label.localeCompare(b.label, 'id'))
  // Periksa relasi seed, tetapi pilihan selalu berasal dari master bersama.
  const teacherIds = new Set(teacherRecords.map((teacher) => teacher.id))
  if (schedules.some((row) => row.teacherId && !teacherIds.has(row.teacherId))) throw new Error('Relasi pengajar jadwal tidak ditemukan.')
  const teachers = teacherRecords.map((teacher) => ({ ...teacher }))
  return { students, teachers, studios: studioRecords }
}

export function emptyScheduleForm() {
  return { student: '', instrument: '', teacher: '', day: '', studio: '', startTime: '', endTime: '', visitAddress: '', locationNotes: '' }
}

export function scheduleStudioOptions(form, options) {
  const teacher = options.teachers.find((item) => item.id === form.teacher && item.instruments.includes(form.instrument))
  return [...(options.studios || initialStudios).filter((studio) => teacher?.studioIds?.includes(studio.id)).map((studio) => studio.name), 'Visit']
}

export function changeScheduleForm(previous, key, value, options) {
  if (key === 'instrument') return previous
  const next = { ...previous, [key]: value }
  if (key === 'student') next.instrument = options.students.find((student) => student.value === value)?.instrument || ''
  if (key === 'student' && !options.teachers.some((teacher) => teacher.id === previous.teacher && teacher.instruments.includes(next.instrument))) next.teacher = ''
  if (['student', 'teacher'].includes(key) && next.studio && !scheduleStudioOptions(next, options).includes(next.studio)) next.studio = ''
  if (next.studio !== 'Visit') {
    next.visitAddress = ''
    next.locationNotes = ''
  }
  return next
}

export function scheduleMasterErrors(form, options) {
  const errors = {}
  const student = options.students.find((item) => item.value === form.student)
  if (student && form.instrument !== student.instrument) errors.instrument = `Instrumen jadwal lama (${form.instrument || '-'}) berbeda dari Data Siswa terbaru (${student.instrument}). Sesuaikan sebelum menyimpan.`
  if (form.teacher && !options.teachers.some((teacher) => teacher.id === form.teacher && teacher.instruments.includes(student?.instrument || form.instrument))) errors.teacher = 'Pengajar tidak sesuai dengan instrumen siswa terbaru. Pilih pengajar yang sesuai.'
  if (form.studio && !scheduleStudioOptions({ ...form, instrument: student?.instrument || form.instrument }, options).includes(form.studio)) errors.studio = 'Studio tidak sesuai dengan penempatan pengajar terbaru. Pilih studio yang sesuai atau Visit.'
  return errors
}
