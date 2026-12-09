import { useCallback } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { scheduleApiError } from '@/services/schedules'
import { formatScheduleTimestamp } from '@/utils/scheduleDates'
import { scheduleFormMessage } from '@/utils/creationCapacity'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'

export default function ScheduleHistory({ scheduleId, reader }) {
  const fetcher = useCallback((options) => reader.history(scheduleId, options), [reader, scheduleId])
  const request = useApiResource(fetcher, scheduleApiError)
  return <section className="schedule-api-history" aria-labelledby="schedule-history-title" aria-busy={request.status === 'loading'}>
    <h3 id="schedule-history-title">Riwayat Perubahan Jadwal</h3>
    <StudioRequestState request={{ ...request, error: scheduleFormMessage(request.error) }} label="riwayat perubahan jadwal" />
    {request.data && (request.data.length ? <ol>{request.data.map((row) => <li key={row.id}>
      <strong>{row.action.replaceAll('_', ' ')}</strong><p><time dateTime={row.createdAt}>{formatScheduleTimestamp(row.createdAt)} WITA</time> · {row.actorName}</p>
      {row.reason && <p>Alasan: {row.reason}</p>}
    </li>)}</ol> : <p>Belum ada riwayat perubahan jadwal.</p>)}
  </section>
}
