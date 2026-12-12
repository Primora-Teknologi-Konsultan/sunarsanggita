import { useCallback, useEffect, useMemo, useState } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { createScheduleReader } from '@/services/scheduleReader'
import { confirmationApiError } from '@/services/scheduleConfirmations'

export function useNotificationHistory(filters, search, fetchNotifications) {
  const [reader] = useState(createScheduleReader)
  const [appliedSearch, setAppliedSearch] = useState(search.trim())
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const timer = setTimeout(() => setAppliedSearch(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])
  useEffect(() => () => reader.clear(), [reader])
  const query = useMemo(() => ({ ...filters, search: appliedSearch }), [filters, appliedSearch])
  const scope = JSON.stringify([query, attempt])
  const fetcher = useCallback(async ({ signal }) => {
    try { return { scope, value: await fetchNotifications(query, { reader, signal, fresh: attempt > 0 }) } }
    catch (error) {
      if (signal?.aborted) throw error
      return { scope, error: confirmationApiError(error).error }
    }
  }, [scope, query, reader, attempt, fetchNotifications])
  const request = useApiResource(fetcher, confirmationApiError)
  const current = request.data?.scope === scope && search.trim() === appliedSearch
  return {
    status: current ? request.data.error ? 'error' : request.status : 'loading',
    data: current && !request.data.error && request.status === 'success' ? request.data.value : null,
    error: current ? request.data.error || '' : '',
    retry: () => setAttempt(value => value + 1),
  }
}
