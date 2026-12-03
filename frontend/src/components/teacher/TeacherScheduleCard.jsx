import { lessonLocation, teacherDateLabel } from '@/utils/teacherDashboard'

export default function TeacherScheduleCard({ schedule, index, date }) {
  const titleId = `teacher-lesson-${schedule.id}`
  const details = [
    ['Nama Siswa', schedule.student], ['Instrumen', schedule.instrument], ['Lokasi', lessonLocation(schedule)],
    ['Tanggal', <time dateTime={date}>{teacherDateLabel(date)}</time>],
    ['Jam', `${schedule.startTime}–${schedule.endTime} WITA`],
  ]
  if (schedule.locationType === 'visit' && schedule.locationNotes) details.push(['Catatan lokasi', schedule.locationNotes])
  return <article className="teacher-lesson" aria-labelledby={titleId}>
    <h3 id={titleId}>Jadwal {index + 1}</h3>
    <dl>{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </article>
}
