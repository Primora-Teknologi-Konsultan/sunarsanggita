import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { notificationStatusLabels } from '@/services/notifications'
import { scheduleDate } from '@/utils/scheduleDates'

function useNotificationToday() {
  const [today, setToday] = useState(scheduleDate)
  useEffect(() => {
    const update = () => setToday(scheduleDate())
    const visible = () => { if (document.visibilityState === 'visible') update() }
    // Local clock only: requests change when the WITA date actually changes.
    const timer = window.setInterval(update, 30000)
    document.addEventListener('visibilitychange', visible)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', visible) }
  }, [])
  return today
}
export function useNotificationListFilters(defaultPeriod) {
  const today = useNotificationToday()
  const [params, setParams] = useSearchParams()
  const paramStatus = params.get('status')
  const routeStatus = Object.keys(notificationStatusLabels).find(key => key === paramStatus || notificationStatusLabels[key] === paramStatus) || ''
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState(() => ({
    status: routeStatus, period: routeStatus === 'GAGAL' ? '' : defaultPeriod,
    type: '', recipient: '', first: '', last: '',
  }))

  if (filters.status !== routeStatus) {
    // Update status and period together before issuing the next request.
    const resetPeriod = routeStatus === 'GAGAL' || filters.status === 'GAGAL'
    setFilters({ ...filters, status: routeStatus, ...(resetPeriod && {
      period: routeStatus === 'GAGAL' ? '' : defaultPeriod, first: '', last: '',
    }) })
    setPage(1)
  }

  const query = useMemo(() => ({ ...filters, today }), [filters, today])
  function change(key, value) {
    if (key === 'status') {
      const next = new URLSearchParams(params)
      if (value) next.set('status', value)
      else next.delete('status')
      setParams(next, { replace: true })
    } else setFilters(previous => ({ ...previous, [key]: value }))
    setPage(1)
  }

  function changeSearch(value) {
    setSearch(value)
    setPage(1)
  }

  function emptyMessage(noun) {
    if (search.trim() || filters.status || filters.recipient || filters.type) return 'Belum ada ' + noun + ' yang sesuai'
    return 'Belum ada ' + noun + (filters.period ? ' pada periode ini' : '')
  }

  return { filters, today, query, search, changeSearch, change, page, setPage, emptyMessage }
}
