import { instrumentNames, physicalStudioNames } from '@/data/musicCatalog'
import { studioByName } from '@/data/studios'

// Keahlian lama dipertahankan bersama referensi desain; bukan data resmi UMKM.
const seed = [
  ['Ayu', ['Gitar', 'Keyboard', 'Drum', 'Piano'], ['Neon']],
  ['Budi', ['Piano', 'Keyboard', 'Vocal'], ['Senja', 'Neon']],
  ['Lina', ['Drum', 'Gitar'], ['Monokrom', 'Chord']],
  ['Wanri', ['Vocal', 'Gitar'], ['Melodi']],
  ['Sandika', ['Keyboard', 'Gitar'], ['Chord']],
  ['Malik', ['Gitar', 'Drum'], ['Melodi']],
  ['Nuri', ['Keyboard', 'Biola', 'Gitar'], ['Senja', 'Monokrom']],
  ['Sami', ['Drum'], ['Tone']],
  ['Wira', ['Gitar', 'Vocal'], ['Senja']],
  ['Bayu', ['Drum'], ['Neon']],
  ['Zaki', ['Keyboard'], ['Melodi']],
]
export const initialTeachers = seed.map(([name, instruments, studios], index) => ({
  id: `teacher-${String(index + 1).padStart(3, '0')}`, accountId: `PG${String(index + 1).padStart(3, '0')}`,
  name, instruments: instruments.filter((item) => instrumentNames.includes(item)),
  studios: studios.filter((item) => physicalStudioNames.includes(item)),
  studioIds: studios.map((name) => studioByName(name)?.id).filter(Boolean),
  pendingInstrumentNames: instruments.filter((item) => !instrumentNames.includes(item)),
  pendingStudioNames: studios.filter((item) => !physicalStudioNames.includes(item)),
  phone: `0824${String(index + 1).padStart(8, '0')}`,
}))

export function teacherIdByName(name) {
  const teacher = initialTeachers.find((row) => row.name === name)
  if (!teacher) throw new Error(`Pengajar seed belum terdaftar: ${name}`)
  return teacher.id
}

export function resolveScheduleTeachers(schedules, teachers) {
  const byId = new Map(teachers.map((row) => [row.id, row]))
  return schedules.map((row) => ({ ...row, teacher: byId.get(row.teacherId)?.name || row.teacher }))
}
