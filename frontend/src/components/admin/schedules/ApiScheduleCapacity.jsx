import { useCallback } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { scheduleApiError } from '@/services/schedules'
import { formatScheduleDate, scheduleCapacityInterval } from '@/utils/scheduleDates'
import { scheduleFormMessage } from '@/utils/creationCapacity'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'

function PhysicalCapacity({ slot, reader }) {
  const interval = scheduleCapacityInterval(slot)
  const fetcher = useCallback((options) => reader.capacity(interval.date, interval.startTime, options), [reader, interval.date, interval.startTime])
  const request = useApiResource(fetcher, scheduleApiError)
  const studio = request.data?.studios.find((row) => row.studioId === slot.studioId)
  const time = `${interval.startTime}–${interval.endDate !== interval.date ? `${formatScheduleDate(interval.endDate)} ` : ''}${interval.endTime} WITA`
  return <div className="schedule-physical-capacity" aria-busy={request.status === 'loading'}>
    <span className="schedule-api-secondary">Studio · {formatScheduleDate(interval.date)}, {time}</span>
    <StudioRequestState request={{ ...request, error: scheduleFormMessage(request.error) }} label="kapasitas studio" />
    {request.status === 'success' && (studio ? <div className={`lesson-capacity${studio.isFull ? ' is-full' : ''}`}>
      <div className="lesson-capacity-meta"><span>{studio.used}/{studio.capacity} siswa</span></div>
      <progress value={Math.min(studio.used, studio.capacity)} max={studio.capacity} aria-label={`${studio.name}: ${studio.used} dari ${studio.capacity} siswa, interval ${time}`} />
      <span className="lesson-capacity-status">{studio.used > studio.capacity ? 'Melebihi kapasitas pada jam ini' : studio.isFull ? 'Penuh pada jam ini' : `Tersedia ${studio.remaining} tempat pada jam ini`}</span>
    </div> : <span className="schedule-api-secondary">Kapasitas Studio ini belum tersedia.</span>)}
  </div>
}

export default function ApiScheduleCapacity({ slot, reader, showClass = true }) {
  if (slot.status === 'DIBATALKAN') return <p className="schedule-api-secondary">Sesi dibatalkan. Tidak memakai kapasitas aktif.</p>
  return <div className="schedule-api-capacity">
    {showClass && <p>Sesi: <strong>{slot.classUsed}/{slot.classCapacity}</strong><span className="schedule-api-secondary">Tersedia {slot.classRemaining} tempat dalam sesi ini</span></p>}
    {slot.locationType === 'visit' ? <span className="schedule-api-secondary">Visit tidak memakai tempat Studio.</span> : <PhysicalCapacity slot={slot} reader={reader} />}
  </div>
}
