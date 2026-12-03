// Registry tunggal siswa dummy. ID tetap; jangan menghubungkan jadwal lewat nama.
const seed = [
  ['Sagara Kavi Navara', 'Gitar'], ['Rani Diva', 'Piano'], ['Dimas Pratama', 'Drum'],
  ['Nadira Putri', 'Vocal'], ['Mahesa Andi', 'Keyboard'], ['Maria', 'Gitar'],
  ['Alya Zahra', 'Keyboard'], ['Kevin Alfarez', 'Gitar'], ['Citra Amelia', 'Drum'], ['Miftahul', 'Piano'],
  ['Raisa Putri', 'Piano'], ['Alvaro', 'Gitar'], ['Zivana', 'Drum'], ['Renita', 'Keyboard'],
  ['Sagara', 'Piano'], ['Rani', 'Vocal'],
  ['Aditya Putra', 'Gitar'], ['Bella Safira', 'Piano'], ['Cahya Kirana', 'Vocal'], ['Daffa Rizki', 'Drum'],
  ['Elena Putri', 'Keyboard'], ['Fajar Ramadhan', 'Gitar'], ['Gita Maharani', 'Vocal'], ['Hafiz Akbar', 'Piano'],
  ['Intan Permata', 'Keyboard'], ['Jihan Aulia', 'Drum'], ['Kania Laras', 'Piano'], ['Luthfi Hakim', 'Gitar'],
  ['Maya Salsabila', 'Vocal'], ['Naufal Ardi', 'Drum'], ['Olivia Ananda', 'Keyboard'], ['Pramudya Bima', 'Gitar'],
  ['Qila Azzahra', 'Piano'], ['Raka Saputra', 'Drum'], ['Salma Nabila', 'Vocal'], ['Tania Amanda', 'Keyboard'],
  ['Umar Farhan', 'Gitar'], ['Vania Aurelia', 'Piano'], ['Wahyu Prakoso', 'Drum'], ['Yasmin Safitri', 'Vocal'],
  ['Zidan Maulana', 'Keyboard'], ['Aruna Lestari', 'Piano'], ['Bagas Wicaksono', 'Gitar'], ['Dara Ayuning', 'Vocal'],
  ['Evan Mahendra', 'Drum'], ['Farah Aziza', 'Keyboard'], ['Galih Purnama', 'Gitar'], ['Hana Melati', 'Piano'],
  ['Irfan Firmansyah', 'Drum'], ['Jasmine Putri', 'Vocal'],
]

export const initialStudents = seed.map(([name, instrument], index) => ({
  id: `student-${String(index + 1).padStart(3, '0')}`, name, instrument,
  parentPhone: `0823${String(index + 1).padStart(8, '0')}`,
}))

// Hanya untuk migrasi seed lama; setelah itu relasi memakai studentId.
export function studentIdByName(name) {
  const student = initialStudents.find((item) => item.name === name)
  if (!student) throw new Error(`Siswa seed belum terdaftar: ${name}`)
  return student.id
}

export function resolveScheduleStudents(schedules, students) {
  const byId = new Map(students.map((student) => [student.id, student]))
  return schedules.map((row) => ({ ...row, student: byId.get(row.studentId)?.name || row.student }))
}
