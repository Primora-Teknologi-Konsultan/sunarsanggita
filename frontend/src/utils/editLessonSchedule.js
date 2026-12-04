import { addLessonSchedule, overlappingCapacitySlots } from '@/utils/addLessonSchedule'

export function scheduleToEditForm(schedule) {
  return {
    student: schedule.studentId, instrument: schedule.instrument, teacher: schedule.teacherId,
    day: String(schedule.day), studio: schedule.locationType === 'visit' ? 'Visit' : schedule.studio,
    startTime: schedule.startTime, endTime: schedule.endTime,
    visitAddress: schedule.visitAddress || '', locationNotes: schedule.locationNotes || '',
  }
}

export function editLessonSchedule(data, id, form, options, today) {
  const original = data.schedules.find((row) => row.id === id)
  if (!original) return { error: 'Jadwal tidak ditemukan. Silakan buka kembali daftar jadwal.' }
  // Lepaskan kuota hanya pada salinan; data asli tetap utuh saat validasi gagal.
  const oldSlots = new Set(original.locationType === 'visit' ? [] : overlappingCapacitySlots(data.capacitySlots, original).map((slot) => slot.id))
  const released = {
    ...data, schedules: data.schedules.filter((row) => row.id !== id),
    capacitySlots: data.capacitySlots.map((slot) => oldSlots.has(slot.id) ? { ...slot, used: Math.max(0, slot.used - 1) } : slot),
  }
  const result = addLessonSchedule(released, form, options, today, id)
  if (result.errors) return result
  const next = result.schedule
  const conflict = released.schedules.some((row) => row.date === next.date && row.teacherId === next.teacherId
    && row.startTime < next.endTime && next.startTime < row.endTime)
  if (conflict) return { errors: { teacher: 'Pengajar memiliki jadwal lain pada waktu tersebut.' }, reason: 'conflict' }
  const originalFields = { ...original }
  delete originalFields.visitAddress
  delete originalFields.locationNotes
  // Pertahankan ID, urutan baris, dan penanda asal statistik; jangan menambah baris.
  const schedule = { ...originalFields, ...next, addedLocally: Boolean(original.addedLocally),
    statisticOrigin: original.statisticOrigin || { date: original.date, locationType: original.locationType } }
  return { schedule, data: { ...data, capacitySlots: result.data.capacitySlots,
    schedules: data.schedules.map((row) => row.id === id ? schedule : row) } }
}
