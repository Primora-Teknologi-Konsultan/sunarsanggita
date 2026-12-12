import { useCallback, useEffect, useMemo, useState } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { createTeacherDashboardReader, teacherDashboardError, TEACHER_DETAIL_BATCH, TEACHER_UPCOMING_BATCH } from '@/services/teacherDashboard'
import { scheduleDate } from '@/utils/scheduleDates'

function useTeacherRequest(reader, date, period, enabled, teacherId) {
  const [attempt, setAttempt] = useState(0)
  const [limit, setLimit] = useState(period === 'today' ? TEACHER_DETAIL_BATCH : TEACHER_UPCOMING_BATCH)
  const scope = `${teacherId}:${date}:${period}:${attempt}:${limit}`
  const fetcher = useCallback(async options => {
    try {
      if (!enabled) throw new Error('Sesi pengajar belum tersedia. Silakan masuk kembali.')
      return { scope, value: await reader.load(date, period, { ...options, fresh: attempt > 0, limit }) }
    } catch (error) {
      if (options.signal?.aborted) throw error
      return { scope, error: teacherDashboardError(error).error }
    }
  }, [reader, date, period, enabled, scope, attempt, limit])
  const request = useApiResource(fetcher, teacherDashboardError)
  const current = request.data?.scope === scope
  return {
    status: current ? request.data.error ? 'error' : request.status : 'loading',
    data: current && !request.data.error && request.status === 'success' ? request.data.value : null,
    error: current ? request.data.error || '' : '',
    retry: () => setAttempt(value => value + 1),
    more: () => setLimit(value => value + (period === 'today' ? TEACHER_DETAIL_BATCH : TEACHER_UPCOMING_BATCH)),
  }
}

export function useTeacherDashboard(user) {
  const [date, setDate] = useState(scheduleDate)
  const reader = useMemo(() => createTeacherDashboardReader(user.teacherId), [user.teacherId])
  useEffect(() => () => reader.clear(), [reader])
  useEffect(() => {
    const update = () => setDate(scheduleDate())
    const visible = () => { if (document.visibilityState === 'visible') update() }
    const timer = window.setInterval(update, 30000)
    document.addEventListener('visibilitychange', visible)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', visible) }
  }, [])
  const today = useTeacherRequest(reader, date, 'today', user.authSource === 'api', user.teacherId)
  const upcoming = useTeacherRequest(reader, date, 'upcoming', user.authSource === 'api', user.teacherId)
  return { date, today, upcoming }
}
