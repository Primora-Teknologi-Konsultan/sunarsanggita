import { lessonLocation, teacherDateLabel } from '@/utils/teacherDashboard'

export default function TeacherScheduleCard({ schedule, index, group = 'today' }) {
  const titleId = `teacher-${group}-lesson-${schedule.scheduleId}`
  const ready = schedule.detailState === 'ready'
  const students = ready ? schedule.enrollments : []
  const details = [
    ['Instrumen', schedule.instrument], ['Lokasi', lessonLocation(schedule)],
    ['Tanggal', <time dateTime={schedule.date}>{teacherDateLabel(schedule.date)}</time>],
    ['Jam', <>{schedule.startTime}–{schedule.endTime} WITA{schedule.endDate !== schedule.date && <> (selesai <time dateTime={schedule.endDate}>{teacherDateLabel(schedule.endDate)}</time>)</>}</>],
  ]
  if (schedule.locationType === 'visit' && schedule.locationNotes) details.push(['Catatan lokasi', schedule.locationNotes])
  return <article className="teacher-lesson">
    <h3 id={titleId}><span className="sr-only">{group === 'today' ? 'Hari ini, ' : 'Mendatang, '}</span>Jadwal {index + 1}</h3>
    {students.length > 1 && <p className="teacher-help">Sesi bersama · {students.length} siswa</p>}
    <dl className="teacher-details">
      <div className="teacher-detail">
        <dt className="teacher-detail-label">Nama Siswa</dt>
        <dd>{!ready ? 'Data siswa belum berhasil dimuat.' : students.length
          ? <ul className="teacher-students" role="list">{students.map(row => <li key={row.enrollmentId}>{row.student}</li>)}</ul>
          : 'Belum ada siswa terdaftar.'}</dd>
      </div>
      {details.map(([label, value]) => <div className="teacher-detail" key={label}>
        <dt className="teacher-detail-label">{label}</dt>
        <dd>{value}</dd>
      </div>)}
    </dl>
  </article>
}
