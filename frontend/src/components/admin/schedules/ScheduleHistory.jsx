import { useCallback } from 'react'
import { ChevronDown } from 'lucide-react'
import { useApiResource } from '@/hooks/useApiResource'
import { scheduleApiError } from '@/services/schedules'
import { formatScheduleTimestamp } from '@/utils/scheduleDates'
import { scheduleFormMessage } from '@/utils/creationCapacity'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'

export default function ScheduleHistory({ scheduleId, reader }) {
  const fetcher = useCallback((options) => reader.history(scheduleId, options), [reader, scheduleId])
  const request = useApiResource(fetcher, scheduleApiError)
  return <details className="schedule-api-history schedule-disclosure" aria-busy={request.status === 'loading'}>
    <summary><h3 id="schedule-history-title">Riwayat Perubahan Jadwal</h3><span className="schedule-history-status">{request.status === 'loading' ? 'Memuat...' : request.status === 'error' ? 'Gagal dimuat' : request.data ? request.data.length + ' perubahan' : ''}</span><ChevronDown size={18} aria-hidden="true" /></summary>
    <StudioRequestState request={{ ...request, error: scheduleFormMessage(request.error) }} label="riwayat perubahan jadwal" />
    {request.data && (request.data.length ? <ol>{request.data.map((row) => <li key={row.id}>
      <strong>{row.action.replaceAll('_', ' ')}</strong><p><time dateTime={row.createdAt}>{formatScheduleTimestamp(row.createdAt)} WITA</time> · {row.actorName}</p>
      {row.reason && <p>Alasan: {row.reason}</p>}
    </li>)}</ol> : <p>Belum ada riwayat perubahan jadwal.</p>)}
  </details>
}
