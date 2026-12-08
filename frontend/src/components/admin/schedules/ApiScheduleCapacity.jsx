import { useCallback } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { scheduleApiError } from '@/services/schedules'
import { formatScheduleDate, scheduleCapacityInterval } from '@/utils/scheduleDates'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'

function PhysicalCapacity({ slot, reader }) {
  const interval = scheduleCapacityInterval(slot)
  const fetcher = useCallback((options) => reader.capacity(interval.date, interval.startTime, options), [reader, interval.date, interval.startTime])
  const request = useApiResource(fetcher, scheduleApiError)
  const studio = request.data?.studios.find((row) => row.studioId === slot.studioId)
  const time = `${interval.startTime}–${interval.endDate !== interval.date ? `${formatScheduleDate(interval.endDate)} ` : ''}${interval.endTime} WITA`
  return <div className="schedule-physical-capacity" aria-busy={request.status === 'loading'}>
    <span className="schedule-api-secondary">Studio fisik · {formatScheduleDate(interval.date)}, {time}</span>
    <StudioRequestState request={request} label="kapasitas studio" />
    {request.status === 'success' && (studio ? <div className={`lesson-capacity${studio.isFull ? ' is-full' : ''}`}>
      <div className="lesson-capacity-meta"><span>{studio.used}/{studio.capacity} siswa</span></div>
      <progress value={Math.min(studio.used, studio.capacity)} max={studio.capacity} aria-label={`${studio.name}: ${studio.used} dari ${studio.capacity} siswa, interval ${time}`} />
      <span className="lesson-capacity-status">{studio.used > studio.capacity ? 'Melebihi kapasitas pada interval ini' : studio.isFull ? 'Penuh pada interval ini' : `Sisa ${studio.remaining} kuota pada interval ini`}</span>
    </div> : <span className="schedule-api-secondary">Studio ini tidak tercantum pada kapasitas studio aktif. Penggunaan fisik belum tersedia.</span>)}
  </div>
}

export default function ApiScheduleCapacity({ slot, reader, showClass = true }) {
  return <div className="schedule-api-capacity">
    {showClass && <p>Kelas: <strong>{slot.classUsed}/{slot.classCapacity}</strong><span className="schedule-api-secondary">Sisa kelas {slot.classRemaining} siswa · seluruh enrollment aktif pada slot ini</span></p>}
    {slot.locationType === 'visit' ? <span className="schedule-api-secondary">Visit tidak menggunakan kapasitas studio fisik.</span> : <PhysicalCapacity slot={slot} reader={reader} />}
  </div>
}
