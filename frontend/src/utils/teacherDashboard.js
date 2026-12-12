export function teacherDateLabel(date, weekday = false) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Makassar', ...(weekday ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${date}T12:00:00+08:00`))
}
export function lessonLocation(row) {
  return row.locationType === 'visit' ? `Visit — ${row.visitAddress || 'Alamat belum tersedia'}` : row.studio || 'Studio belum tersedia'
}
export function spokenTime(time) {
  const [hour, minute] = time.split(':').map(Number)
  const period = hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam'
  return `pukul ${hour % 12 || 12}${minute ? ` lewat ${minute} menit` : ''} ${period}`
}
export function buildTeacherSummary(name, date, sessions) {
  if (sessions.some(slot => slot.detailState !== 'ready' || !Array.isArray(slot.enrollments))) return ''
  const intro = `Selamat datang, ${name}. Hari ini ${teacherDateLabel(date, true)}, Anda memiliki ${sessions.length} sesi les.`
  if (!sessions.length) return `${intro} Tidak ada jadwal les hari ini.`
  return `${intro} ${sessions.map((slot, index) => {
    const students = slot.enrollments.map(row => row.student).join(', ')
    const endDate = slot.endDate !== slot.date ? ` pada ${teacherDateLabel(slot.endDate)}` : ''
    return `Jadwal ${index + 1}, ${spokenTime(slot.startTime)} sampai ${spokenTime(slot.endTime)}${endDate}, WITA. ${students ? `Bersama ${students}.` : 'Belum ada siswa terdaftar.'} Instrumen ${slot.instrument}, bertempat di ${lessonLocation(slot)}.${slot.locationType === 'visit' && slot.locationNotes ? ` Catatan lokasi: ${slot.locationNotes}.` : ''}`
  }).join(' ')}`
}
