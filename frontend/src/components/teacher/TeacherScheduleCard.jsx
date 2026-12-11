import { lessonLocation, teacherDateLabel } from '@/utils/teacherDashboard'

export default function TeacherScheduleCard({ schedule, index, group = 'today' }) {
  const titleId = `teacher-${group}-lesson-${schedule.scheduleId}`
  const ready = schedule.detailState === 'ready'
  const students = ready ? schedule.enrollments : []
  const details = [
    ['Nama Siswa', !ready ? 'Data siswa belum berhasil dimuat.' : students.length ? <ul className="teacher-students">{students.map(row => <li key={row.enrollmentId}>{row.student}</li>)}</ul> : 'Belum ada siswa terdaftar.'],
    ['Instrumen', schedule.instrument], ['Lokasi', lessonLocation(schedule)],
    ['Tanggal', <time dateTime={schedule.date}>{teacherDateLabel(schedule.date)}</time>],
    ['Jam', <>{schedule.startTime}–{schedule.endTime} WITA{schedule.endDate !== schedule.date && <> (selesai <time dateTime={schedule.endDate}>{teacherDateLabel(schedule.endDate)}</time>)</>}</>],
  ]
  if (schedule.locationType === 'visit' && schedule.locationNotes) details.push(['Catatan lokasi', schedule.locationNotes])
  return <article className="teacher-lesson" aria-labelledby={titleId}>
    <h3 id={titleId}>Jadwal {index + 1}</h3>
    {students.length > 1 && <p className="teacher-help">Sesi bersama · {students.length} siswa</p>}
    <dl>{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </article>
}
