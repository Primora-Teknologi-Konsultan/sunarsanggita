import { validateTeacher } from '@/utils/addTeacher'
import { normalizeMobilePhone } from '@/utils/phone'
import { instrumentNames } from '@/data/musicCatalog'
import { initialStudios } from '@/data/studios'

export function teacherToEditForm(teacher) {
  return { name: teacher.name, phone: teacher.phone,
    instruments: [...teacher.instruments, ...(teacher.pendingInstrumentNames || [])],
    studios: [...teacher.studios, ...(teacher.pendingStudioNames || [])] }
}

export function teacherEditCatalogs(teacher, studios = initialStudios) {
  // Pilihan warisan tetap dapat dipertahankan, tanpa membuat master studio baru.
  return { instruments: [...new Set([...instrumentNames, ...(teacher.pendingInstrumentNames || [])])],
    studios: [...new Set([...studios.map((studio) => studio.name), ...(teacher.pendingStudioNames || [])])] }
}

export function teacherScheduleConflicts(teacher, form, schedules) {
  const original = teacherToEditForm(teacher)
  const removedInstruments = original.instruments.filter((name) => !form.instruments.includes(name))
  const removedStudios = original.studios.filter((name) => !form.studios.includes(name))
  const related = schedules.filter((row) => row.teacherId === teacher.id)
  return {
    instruments: related.filter((row) => removedInstruments.includes(row.instrument)).length,
    studios: related.filter((row) => row.locationType !== 'visit' && removedStudios.includes(row.studio)).length,
  }
}

export function editTeacher(teachers, id, form, schedules, studios = initialStudios) {
  const original = teachers.find((teacher) => teacher.id === id)
  if (!original) return { error: 'Terjadi kesalahan. Silakan coba kembali.' }
  const errors = validateTeacher(form, teacherEditCatalogs(original, studios))
  if (Object.keys(errors).length) return { errors }
  const conflicts = teacherScheduleConflicts(original, form, schedules)
  if (conflicts.instruments) errors.instruments = `${conflicts.instruments} jadwal terkait masih memakai instrumen yang dihapus. Sesuaikan jadwal tersebut terlebih dahulu.`
  if (conflicts.studios) errors.studios = `${conflicts.studios} jadwal terkait masih memakai studio yang dihapus. Sesuaikan jadwal tersebut terlebih dahulu.`
  if (Object.keys(errors).length) return { errors, reason: 'schedule-conflict' }
  const teacher = { ...original, name: form.name.trim(), phone: normalizeMobilePhone(form.phone),
    instruments: form.instruments.filter((name) => instrumentNames.includes(name)),
    studios: form.studios.filter((name) => studios.some((studio) => studio.name === name)),
    studioIds: studios.filter((studio) => form.studios.includes(studio.name)).map((studio) => studio.id),
    pendingInstrumentNames: form.instruments.filter((name) => !instrumentNames.includes(name)),
    pendingStudioNames: form.studios.filter((name) => !studios.some((studio) => studio.name === name)) }
  return { teacher, teachers: teachers.map((row) => row.id === id ? teacher : row) }
}
