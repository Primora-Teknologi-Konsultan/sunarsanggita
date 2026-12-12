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
    <div className="teacher-details">
      <div className="teacher-detail"><p className="teacher-detail-label">Nama Siswa<span className="sr-only">:</span></p>
        {!ready ? <p>Data siswa belum berhasil dimuat.</p> : students.length ? <ul className="teacher-students">{students.map(row => <li key={row.enrollmentId}>{row.student}</li>)}</ul> : <p>Belum ada siswa terdaftar.</p>}
      </div>
      {details.map(([label, value]) => <p className="teacher-detail" key={label}><strong className="teacher-detail-label">{label}<span className="sr-only">:</span></strong>{' '}<span>{value}</span></p>)}
    </div>
  </article>
}
