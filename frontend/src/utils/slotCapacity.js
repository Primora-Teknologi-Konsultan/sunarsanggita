// Kuota dummy menggambarkan penggunaan interval, bukan total siswa harian.
export function overlappingCapacitySlots(slots, { date, studio, studioId, startTime, endTime }) {
  return slots.filter((slot) => slot.date === date && (studioId ? slot.studioId === studioId : slot.studio === studio)
    && slot.startTime < endTime && startTime < slot.endTime)
}

export function slotUsage(slots, interval) {
  return Math.max(0, ...overlappingCapacitySlots(slots, interval).map((slot) => slot.used))
}
