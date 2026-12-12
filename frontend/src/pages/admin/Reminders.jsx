import { useSearchParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import AdminHeader from '@/components/admin/AdminHeader'
import ConfirmationTable from '@/components/admin/confirmations/ConfirmationTable'
import NotificationStats from '@/components/admin/confirmations/NotificationStats'
import NotificationFilters from '@/components/admin/confirmations/NotificationFilters'
import { notificationStatusLabels } from '@/services/notifications'
import { Button } from '@/components/ui/button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import { SkeletonTable } from '@/components/common/DataLoadingBoundary'
import { useNotificationHistory } from '@/hooks/useNotificationHistory'
import { getReminderNotifications } from '@/services/reminders'
import { scheduleDate } from '@/utils/scheduleDates'
import { paginateItems } from '@/utils/pagination'
import './scheduleConfirmations.css'
import './reminders.css'

function useReminderToday() {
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
export default function Reminders() {
  const today = useReminderToday()
  const [routeFilters] = useSearchParams()
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(() => ({
    status: Object.keys(notificationStatusLabels).find(key => key === routeFilters.get('status') || notificationStatusLabels[key] === routeFilters.get('status')) || '',
    period: '', recipient: '', first: '', last: '',
  }))
  const query = useMemo(() => ({ ...filters, today }), [filters, today])
  const request = useNotificationHistory(query, search, getReminderNotifications)
  const { data, status } = request
  const [page, setPage] = useState(1)
  const pagination = paginateItems(data?.rows || [], page, 10)
  const filtered = Boolean(search.trim() || filters.status || filters.recipient || filters.period)
  useEffect(() => { document.title = 'Pengingat | Sunar Sanggita Music' }, [])
  function change(key, value) { setFilters(previous => ({ ...previous, [key]: value })); setPage(1) }
  return <div className="confirmation-page reminder-page">
    <AdminHeader today={today} title="Pengingat" breadcrumb="Pengingat" subtitle="Pantau waktu pengingat dan status pesannya." />
    <NotificationStats data={data} loading={status === 'loading'} />
    <section className="confirmation-table-card" aria-labelledby="reminder-title">
      <NotificationFilters prefix="reminder" title="Daftar Pengingat" titleId="reminder-title" reminder
        search={search} onSearchChange={value => { setSearch(value); setPage(1) }} filters={filters} onChange={change}
        period={filters.period} onPeriodChange={value => change('period', value)} first={filters.first} last={filters.last} loading={status === 'loading'} onRefresh={request.retry} />
      <div aria-busy={status === 'loading'}>
        {status === 'loading' ? <><p className="confirmation-state" role="status"><LoadingSpinner />Memuat pengingat...</p><SkeletonTable columns={5} /></> :
          status === 'error' ? <div className="data-load-error" role="alert"><p>{request.error}</p><Button variant="outline" onClick={request.retry}>Coba Lagi</Button></div> : <>
            {data.truncated && <p className="confirmation-state" role="status">Menampilkan {data.rows.length} dari {data.matching} pengingat. Persempit periode atau pencarian untuk melihat lainnya.</p>}
            {data.namesIncomplete && <p className="confirmation-state" role="status">Sebagian nama pengajar belum dimuat. Gunakan Muat Ulang untuk mencoba lagi.</p>}
            <ConfirmationTable embedded reminder pagination={pagination} matching={data.matching} onPageChange={setPage} emptyMessage={filtered ? 'Tidak ada pengingat yang sesuai' : 'Belum ada pengingat'} />
            <details className="confirmation-help"><summary>Tentang pengingat</summary><p>Daftar dibatasi 100 pengingat. Ringkasan menghitung seluruh pesan yang sesuai. Persempit periode atau pencarian untuk melihat lainnya.</p><p>Kanal Internal atau WhatsApp mengikuti catatan pesan. Waktu pengingat sesuai catatan; rincian memakai data terkini, termasuk pesan lama.</p></details>
          </>}
      </div>
    </section>
  </div>
}
