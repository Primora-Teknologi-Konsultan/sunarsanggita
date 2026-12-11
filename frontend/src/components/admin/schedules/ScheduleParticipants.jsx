import { confirmationLabels, isActiveScheduleEnrollment } from '@/services/schedules'

export default function ScheduleParticipants({ enrollments, enrollmentId, canceledSession = false }) {
  return <ul className="schedule-participant-list">{enrollments.map(row => <li key={row.enrollmentId} data-selected={row.enrollmentId === enrollmentId || undefined}>
    <div className="schedule-participant-name"><h4 id={'participant-' + row.enrollmentId}>{row.student}</h4>{row.enrollmentId === enrollmentId && <span className="schedule-participant-selected">Dipilih</span>}</div>
    <dl className="schedule-participant-status">
      <div><dt>Status Pendaftaran</dt><dd>{canceledSession && isActiveScheduleEnrollment(row) ? 'Sesi dibatalkan' : isActiveScheduleEnrollment(row) ? 'Aktif' : 'Dibatalkan'}</dd></div>
      <div><dt>Konfirmasi Siswa</dt><dd>{confirmationLabels[row.confirmationStatus]}</dd></div>
    </dl>
  </li>)}</ul>
}
