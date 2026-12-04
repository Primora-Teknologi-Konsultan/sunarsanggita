import { prepareStudent } from '@/utils/addStudent'

export function studentToEditForm(student) {
  return { name: student.name, instrument: student.instrument, parentPhone: student.parentPhone }
}

export function studentInstrumentMismatch(student, instrument, schedules) {
  if (instrument === student.instrument || !instrument) return 0
  return schedules.filter((row) => row.studentId === student.id && row.instrument !== instrument).length
}

export function editStudent(students, id, form, schedules) {
  const original = students.find((student) => student.id === id)
  if (!original) return { error: 'Terjadi kesalahan. Silakan coba kembali.' }
  const result = prepareStudent(form, original.id)
  if (result.errors) return result
  const student = { ...original, ...result.student }
  return { student, students: students.map((row) => row.id === id ? student : row),
    warningCount: studentInstrumentMismatch(original, student.instrument, schedules) }
}
