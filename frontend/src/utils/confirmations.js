export const confirmationStatuses = ['Terkirim', 'Menunggu', 'Gagal']

export function scheduleSnapshot(schedule) {
  return {
    scheduleId: schedule.id, studentId: schedule.studentId, studentName: schedule.student,
    teacherId: schedule.teacherId, teacherName: schedule.teacher, instrument: schedule.instrument,
    studioId: schedule.studioId || null, studio: schedule.studio || null, locationType: schedule.locationType,
    visitAddress: schedule.visitAddress || '', locationNotes: schedule.locationNotes || '',
    day: schedule.day, date: schedule.date, startTime: schedule.startTime, endTime: schedule.endTime,
  }
}

const changeFields = ['studentId', 'teacherId', 'instrument', 'studioId', 'locationType', 'visitAddress', 'locationNotes', 'date', 'startTime', 'endTime']

export function scheduleChanges(previous, next) {
  if (!previous) return {}
  const before = scheduleSnapshot(previous), after = scheduleSnapshot(next)
  return Object.fromEntries(changeFields.filter((key) => before[key] !== after[key]).map((key) => [key, { before: before[key], after: after[key] }]))
}

export function createConfirmationPair({ schedule, previous = null, students, teachers, type, eventId, createdAt }) {
  if (type === 'Perubahan Jadwal' && !Object.keys(scheduleChanges(previous, schedule)).length) return []
  const student = students.find((row) => row.id === schedule.studentId)
  const teacher = teachers.find((row) => row.id === schedule.teacherId)
  if (!student || !teacher) throw new Error('Penerima konfirmasi tidak ditemukan.')
  const current = { ...schedule, student: student.name, teacher: teacher.name }
  return [
    { recipientType: 'Orang tua', recipientName: `Orang tua ${student.name}`, destinationPhone: student.parentPhone, suffix: 'parent' },
    { recipientType: 'Pengajar', recipientName: teacher.name, destinationPhone: teacher.phone, suffix: 'teacher' },
  ].map(({ suffix, ...recipient }) => ({
    id: `${eventId}-${suffix}`, eventId, scheduleId: schedule.id, studentId: student.id, teacherId: teacher.id,
    studentName: student.name, type, ...recipient, status: 'Menunggu', createdAt, sentAt: null, lastAttemptAt: null,
    scheduleSnapshot: scheduleSnapshot(current),
    changes: previous ? scheduleChanges(previous, schedule) : {},
    previousSnapshot: previous ? scheduleSnapshot(previous) : null,
    previousRecipients: previous ? {
      studentId: previous.studentId, teacherId: previous.teacherId,
      parentPhone: students.find((row) => row.id === previous.studentId)?.parentPhone || null,
      teacherPhone: teachers.find((row) => row.id === previous.teacherId)?.phone || null,
    } : null,
  }))
}

export function applyScheduleConfirmationCommit(state, data, messages) {
  const existingIds = new Set(state.confirmations.map((row) => row.id))
  return { ...state, data, confirmations: [...state.confirmations, ...messages.filter((row) => !existingIds.has(row.id))] }
}

export function confirmationCounts(rows) {
  return Object.fromEntries(confirmationStatuses.map((status) => [status, rows.filter((row) => row.status === status).length]))
}

export function filterConfirmations(rows, search, status) {
  const query = search.trim().toLocaleLowerCase('id-ID')
  return rows.filter((row) => row.studentName.toLocaleLowerCase('id-ID').includes(query) && (!status || row.status === status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
}

export function confirmationDeliveryTime(row) {
  return row.status === 'Terkirim' ? row.sentAt : row.status === 'Gagal' ? row.lastAttemptAt : null
}

export function formatConfirmationTime(value) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value)).replace(/\.(\d{2})$/, ':$1')
}
