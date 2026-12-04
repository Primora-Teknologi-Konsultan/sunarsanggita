export const initialStudios = [
  { id: 'studio-neon', name: 'Neon', location: 'Lokasi A', maxCapacity: 6 },
  { id: 'studio-senja', name: 'Senja', location: 'Lokasi B', maxCapacity: 6 },
  { id: 'studio-monokrom', name: 'Monokrom', location: 'Lokasi C', maxCapacity: 6 },
  { id: 'studio-chord', name: 'Chord', location: 'Lokasi D', maxCapacity: 6 },
  { id: 'studio-melodi', name: 'Melodi', location: 'Lokasi E', maxCapacity: 6 },
  { id: 'studio-tone', name: 'Tone', location: 'Lokasi F', maxCapacity: 6 },
]

export function studioByName(name, studios = initialStudios) {
  return studios.find((studio) => studio.name === name)
}

export function resolveStudioReferences(data, studios) {
  const byId = new Map(studios.map((studio) => [studio.id, studio]))
  return { ...data,
    schedules: data.schedules.map((row) => ({ ...row, studio: byId.get(row.studioId)?.name || row.studio })),
    capacitySlots: data.capacitySlots.map((slot) => ({ ...slot, studio: byId.get(slot.studioId)?.name || slot.studio,
      maximum: byId.get(slot.studioId)?.maxCapacity ?? slot.maximum })),
  }
}

export function resolveTeacherStudios(teachers, studios) {
  const byId = new Map(studios.map((studio) => [studio.id, studio]))
  return teachers.map((teacher) => ({ ...teacher, studios: (teacher.studioIds || []).map((id) => byId.get(id)?.name).filter(Boolean) }))
}
