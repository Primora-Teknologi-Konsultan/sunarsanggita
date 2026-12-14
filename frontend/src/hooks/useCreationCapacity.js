import { useCallback, useState } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { scheduleCreationIntervals } from '@/services/scheduleCreation'
import { scheduleApiError } from '@/services/schedules'
import { creationCapacityContext, scheduleFormMessage, summarizeCreationCapacity } from '@/utils/creationCapacity'

export function useCreationCapacity(form, studio, reader, { excludeScheduleId = '', storedDurationMinutes } = {}) {
  const [attempt, setAttempt] = useState(0)
  const baseContext = creationCapacityContext(form, studio, storedDurationMinutes)
  const context = baseContext && excludeScheduleId ? JSON.stringify({ ...JSON.parse(baseContext), excludeScheduleId }) : baseContext
  const key = `${context}:${attempt}`
  const fetcher = useCallback(async ({ signal }) => {
    if (!context) return null
    const input = JSON.parse(context)
    try {
      const rows = await Promise.all(input.dates.flatMap(date => scheduleCreationIntervals({ ...input, date }, storedDurationMinutes)).map(async (interval) => {
        const data = await reader.capacity(interval.date, interval.startTime, { signal, fresh: attempt > 0, ...(input.excludeScheduleId ? { excludeScheduleId: input.excludeScheduleId } : {}) })
        return { ...interval, studio: data.studios.find((row) => row.studioId === input.studioId) || null }
      }))
      return { key, rows, summary: summarizeCreationCapacity(rows, input.maxCapacity) }
    } catch (error) {
      if (signal?.aborted) throw error
      return { key, error: scheduleFormMessage(scheduleApiError(error).error) }
    }
  }, [reader, context, key, attempt, storedDurationMinutes])
  const request = useApiResource(fetcher, scheduleApiError)
  const current = request.data?.key === key ? request.data : null
  const status = !context ? 'idle' : !current || request.status === 'loading' ? 'loading' : current.error ? 'error' : 'success'
  return { status, data: status === 'success' ? current : null, error: current?.error || '', load: () => setAttempt((value) => value + 1) }
}
