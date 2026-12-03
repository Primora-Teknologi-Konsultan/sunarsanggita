import { paginateItems } from '@/utils/pagination'

export function filterLessonSchedules(schedules, { day, studio = '', instrument = '', teacher = '', search = '' }) {
  const query = search.trim().toLocaleLowerCase('id-ID')
  return schedules.filter((row) => row.day === day
    && (!studio || (studio === 'Visit' ? row.locationType === 'visit' : row.studio === studio))
    && (!instrument || row.instrument === instrument)
    && (!teacher || row.teacherId === teacher)
    && (!query || row.student.toLocaleLowerCase('id-ID').includes(query) || row.teacher.toLocaleLowerCase('id-ID').includes(query)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.id.localeCompare(b.id))
}

export function paginateSchedules(rows, page, pageSize = 6) {
  return paginateItems(rows, page, pageSize)
}
