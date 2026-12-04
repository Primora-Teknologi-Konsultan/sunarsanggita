import { validateStudio } from '@/utils/addStudio'
import { slotUsage } from '@/utils/slotCapacity'
import { formatDate } from '@/utils/dates'

export function studioToEditForm(studio) {
  return { name: studio.name, location: studio.location, maxCapacity: String(studio.maxCapacity) }
}

export function studioCapacityConflict(studioId, capacity, data, now = new Date()) {
  const relevant = data.capacitySlots.filter((slot) => slot.studioId === studioId
    && slot.locationType !== 'visit'
    && !['completed', 'cancelled', 'selesai', 'dibatalkan'].includes(slot.status)
    && new Date(`${slot.date}T${slot.endTime}:00+07:00`).getTime() > now.getTime())
  for (const slot of relevant) {
    const used = slotUsage(relevant, slot)
    if (used > capacity) return { ...slot, used }
  }
  return null
}

export function editStudio(studios, id, form, data, now = new Date()) {
  const original = studios.find((studio) => studio.id === id)
  if (!original) return { error: 'Terjadi kesalahan. Silakan coba kembali.' }
  const errors = validateStudio(form, studios.filter((studio) => studio.id !== id))
  if (Object.keys(errors).length) return { errors }
  const capacity = Number(form.maxCapacity)
  const conflict = capacity < original.maxCapacity ? studioCapacityConflict(id, capacity, data, now) : null
  if (conflict) return { errors: { maxCapacity: `Kapasitas tidak dapat dikurangi menjadi ${capacity} siswa karena terdapat slot dengan ${conflict.used} siswa yang sudah terjadwal (${formatDate(conflict.date, { dateStyle: 'full' })}, ${conflict.startTime}–${conflict.endTime}). Sesuaikan jadwal terkait terlebih dahulu.` }, reason: 'capacity' }
  const studio = { ...original, name: form.name.trim(), location: form.location.trim(), maxCapacity: capacity }
  return { studio, studios: studios.map((row) => row.id === id ? studio : row) }
}
