import { instrumentOptions, weekdays } from '@/data/lessonSchedules'
import { initialStudios } from '@/data/studios'
import { scheduleStudioOptions, scheduleTimeOptions } from '@/data/scheduleForm'
import { parseDate, shiftDate } from '@/utils/dates'
import { overlappingCapacitySlots, slotUsage } from '@/utils/slotCapacity'
export { overlappingCapacitySlots } from '@/utils/slotCapacity'

const fullCapacityMessage = 'Studio sudah penuh pada rentang waktu ini. Pilih studio atau jam lain.'
const teacherConflictMessage = 'Pengajar memiliki jadwal lain pada waktu tersebut.'

export function scheduleDateForDay(today, day) {
  const monday = shiftDate(today, -((parseDate(today).getUTCDay() + 6) % 7))
  return shiftDate(monday, (Number(day) + 6) % 7)
}

export function validateNewSchedule(form, data, options, today) {
  const errors = {}
  if (!options.students.some((student) => student.value === form.student)) errors.student = 'Pilih siswa.'
  if (!instrumentOptions.includes(form.instrument)) errors.instrument = 'Pilih instrumen.'
  const student = options.students.find((item) => item.value === form.student)
  if (student && form.instrument !== student.instrument) errors.instrument = 'Instrumen jadwal harus sesuai dengan Data Siswa terbaru. Pilih ulang siswa untuk menyesuaikan instrumen.'
  if (!options.teachers.some((teacher) => teacher.id === form.teacher && teacher.instruments.includes(form.instrument))) errors.teacher = 'Pilih pengajar yang sesuai dengan instrumen.'
  if (form.day === '' || !weekdays.some((day) => day.value === Number(form.day))) errors.day = 'Pilih hari.'
  const studio = (options.studios || initialStudios).find((item) => item.name === form.studio)
  if (form.studio !== 'Visit' && !studio) errors.studio = 'Pilih studio atau lokasi.'
  else if (!scheduleStudioOptions(form, options).includes(form.studio)) errors.studio = 'Studio tidak sesuai dengan penempatan pengajar. Pilih studio yang tersedia atau Visit.'
  if (form.studio === 'Visit' && !form.visitAddress.trim()) errors.visitAddress = 'Alamat Visit wajib diisi.'
  if (!scheduleTimeOptions.includes(form.startTime)) errors.startTime = 'Pilih jam mulai.'
  if (!scheduleTimeOptions.includes(form.endTime)) errors.endTime = 'Pilih jam selesai.'
  if (!errors.startTime && !errors.endTime && form.endTime <= form.startTime) errors.endTime = 'Jam selesai harus lebih besar daripada jam mulai.'
  if (!errors.day && !errors.studio && !errors.startTime && !errors.endTime && form.studio !== 'Visit') {
    if (slotUsage(data.capacitySlots, { ...form, studioId: studio.id, date: scheduleDateForDay(today, form.day) }) >= studio.maxCapacity) errors.studio = fullCapacityMessage
  }
  if (!errors.teacher && !errors.day && !errors.startTime && !errors.endTime) {
    const date = scheduleDateForDay(today, form.day)
    if (data.schedules.some((row) => row.date === date && row.teacherId === form.teacher && row.startTime < form.endTime && form.startTime < row.endTime)) errors.teacher = teacherConflictMessage
  }
  return errors
}

// Transformasi immutable agar nantinya dapat diganti response REST API.
export function addLessonSchedule(data, form, options, today, id) {
  const errors = validateNewSchedule(form, data, options, today)
  if (Object.keys(errors).length) return { errors, reason: errors.studio === fullCapacityMessage ? 'capacity' : errors.teacher === teacherConflictMessage ? 'conflict' : 'validation' }
  const date = scheduleDateForDay(today, form.day)
  const isVisit = form.studio === 'Visit'
  const studio = isVisit ? null : (options.studios || initialStudios).find((item) => item.name === form.studio)
  const overlapping = isVisit ? [] : overlappingCapacitySlots(data.capacitySlots, { ...form, studioId: studio.id, date })
  const existingSlot = overlapping.find((slot) => slot.startTime === form.startTime && slot.endTime === form.endTime)
  const slotId = isVisit ? null : existingSlot?.id || `${date}/${studio.id}/${form.startTime}/${form.endTime}`
  const overlappingIds = new Set(overlapping.map((slot) => slot.id))
  const capacitySlots = data.capacitySlots.map((slot) => overlappingIds.has(slot.id) ? { ...slot, used: slot.used + 1, maximum: studio.maxCapacity } : slot)
  if (!isVisit && !capacitySlots.some((slot) => slot.id === slotId)) {
    capacitySlots.push({ id: slotId, date, studio: form.studio, studioId: studio.id, startTime: form.startTime, endTime: form.endTime,
      used: slotUsage(data.capacitySlots, { ...form, studioId: studio.id, date }) + 1,
      maximum: studio.maxCapacity })
  }
  const schedule = {
    id, date, day: Number(form.day), studentId: form.student,
    student: options.students.find((student) => student.value === form.student).label, instrument: form.instrument,
    teacherId: form.teacher, teacher: options.teachers.find((teacher) => teacher.id === form.teacher).name, startTime: form.startTime, endTime: form.endTime,
    studio: isVisit ? null : form.studio, studioId: studio?.id || null, locationType: isVisit ? 'visit' : 'studio', slotId,
    ...(isVisit ? { visitAddress: form.visitAddress.trim(), locationNotes: form.locationNotes.trim() } : {}),
    addedLocally: true,
  }
  return { data: { ...data, schedules: [...data.schedules, schedule], capacitySlots }, schedule }
}

export function updatedScheduleStatistics(statistics, schedules, today) {
  const added = schedules.filter((row) => row.addedLocally)
  const increments = {
    total: added.length,
    today: added.filter((row) => row.date === today).length,
    upcoming: added.filter((row) => row.date > today).length,
    visit: added.filter((row) => row.locationType === 'visit').length,
  }
  // Jadwal bawaan memakai delta terhadap keadaan sebelum edit pertama.
  for (const row of schedules.filter((item) => !item.addedLocally && item.statisticOrigin)) {
    increments.today += Number(row.date === today) - Number(row.statisticOrigin.date === today)
    increments.upcoming += Number(row.date > today) - Number(row.statisticOrigin.date > today)
    increments.visit += Number(row.locationType === 'visit') - Number(row.statisticOrigin.locationType === 'visit')
  }
  return statistics.map((stat) => ({ ...stat, value: stat.value + (increments[stat.id] || 0) }))
}
