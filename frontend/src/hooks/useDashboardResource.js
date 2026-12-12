import { useCallback, useState } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { dashboardApiError } from '@/services/dashboard'

export function useDashboardResource(key, fetcher) {
  const [attempt, setAttempt] = useState(0)
  const scope = `${key}:${attempt}`
  const load = useCallback(async options => {
    try { return { scope, value: await fetcher({ ...options, fresh: attempt > 0 }) } }
    catch (error) {
      if (options.signal?.aborted) throw error
      return { scope, error: dashboardApiError(error).error }
    }
  }, [fetcher, scope, attempt])
  const request = useApiResource(load, dashboardApiError)
  const current = request.data?.scope === scope
  return {
    status: current ? request.data.error ? 'error' : request.status : 'loading',
    data: current && !request.data.error && request.status === 'success' ? request.data.value : null,
    error: current ? request.data.error || '' : '',
    retry: () => setAttempt(value => value + 1),
  }
}
