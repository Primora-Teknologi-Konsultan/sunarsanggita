export default function SlotCapacity({ slot }) {
  if (!slot) return <span aria-label="Tidak menggunakan kapasitas studio">-</span>
  const full = slot.used >= slot.maximum
  const time = `${slot.startTime}–${slot.endTime}`
  return <div className={`lesson-capacity${full ? ' is-full' : ''}`}>
    <div className="lesson-capacity-meta"><span>{slot.used}/{slot.maximum}</span><span>{time}</span></div>
    <progress value={slot.used} max={slot.maximum} aria-label={`${slot.studio}, ${time}: ${slot.used} dari ${slot.maximum} kuota`} />
    <span className="lesson-capacity-status">{full ? 'Penuh' : `Sisa ${slot.maximum - slot.used} kuota`}</span>
  </div>
}
