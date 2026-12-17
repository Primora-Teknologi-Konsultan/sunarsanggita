import { useCallback } from 'react'
import { History } from 'lucide-react'
import { useApiResource } from '@/hooks/useApiResource'
import { getStudentStatusHistory, studentApiError, studentStatusLabel } from '@/services/students'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'

const historyDate = (value) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' }).format(new Date(value))

export default function StudentStatusHistory({ studentId }) {
  const fetcher = useCallback((options) => getStudentStatusHistory(studentId, options), [studentId])
  const request = useApiResource(fetcher, studentApiError)
  return <section className="student-status-history studio-detail-metric record-detail-history" aria-labelledby="student-status-history-title" aria-busy={request.status === 'loading'}>
    <h3 id="student-status-history-title"><History size={18} aria-hidden="true" />Riwayat Status</h3>
    <StudioRequestState request={request} label="riwayat status siswa" />
    {request.data && (request.data.length ? <ol>{request.data.map((row) => <li key={row.id}>
      <p><strong>{studentStatusLabel(row.previousStatus)} → {studentStatusLabel(row.newStatus)}</strong></p>
      <p><time dateTime={row.createdAt}>{historyDate(row.createdAt)} WITA</time> · {row.actor.name}</p>
      {row.reason && <p>Alasan: {row.reason}</p>}
    </li>)}</ol> : <p>Belum ada riwayat perubahan status.</p>)}
  </section>
}
