import { useCallback, useEffect, useRef, useState } from 'react'
import { studioApiError } from '@/services/studios'

// Resource API terpisah dari AdminDataProvider yang masih menyimpan simulasi.
export function useApiResource(fetcher, formatError = studioApiError) {
  const [state, setState] = useState({ status: 'loading', data: null, error: '' })
  const sequence = useRef(0)
  const load = useCallback(async ({ signal, keepData = false } = {}) => {
    const request = ++sequence.current
    setState((previous) => ({ status: 'loading', data: keepData ? previous.data : null, error: '' }))
    try {
      const data = await fetcher({ signal })
      if (sequence.current === request && !signal?.aborted) setState({ status: 'success', data, error: '' })
      return data
    } catch (error) {
      if (sequence.current === request && !signal?.aborted) {
        setState((previous) => ({ ...previous, status: 'error', error: formatError(error).error }))
      }
      return null
    }
  }, [fetcher, formatError])
  const invalidate = useCallback(() => { sequence.current++ }, [])
  useEffect(() => {
    const controller = new AbortController()
    void load({ signal: controller.signal })
    return () => { controller.abort(); invalidate() }
  }, [load, invalidate])
  const accept = useCallback((update) => {
    sequence.current++
    setState((previous) => ({ status: 'success', data: typeof update === 'function' ? update(previous.data) : update, error: '' }))
  }, [])
  return { ...state, load, accept }
}
