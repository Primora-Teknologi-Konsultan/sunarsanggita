import { useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import AdminHeader from '@/components/admin/AdminHeader'
import ConfirmationTable from '@/components/admin/confirmations/ConfirmationTable'
import NotificationStats from '@/components/admin/confirmations/NotificationStats'
import NotificationFilters from '@/components/admin/confirmations/NotificationFilters'
import { reminderFilters } from '@/services/reminders'
import { Button } from '@/components/ui/button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import { SkeletonTable } from '@/components/common/DataLoadingBoundary'
import { useConfirmationNotifications } from '@/hooks/useConfirmationNotifications'
import { notificationStatusLabels } from '@/services/notifications'
import { scheduleDate } from '@/utils/scheduleDates'
import { paginateItems } from '@/utils/pagination'
import './scheduleConfirmations.css'

export default function ScheduleConfirmations() {
  const [routeFilters] = useSearchParams()
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState('')
  const [filters, setFilters] = useState(() => ({
    status: Object.keys(notificationStatusLabels).find(key => key === routeFilters.get('status') || notificationStatusLabels[key] === routeFilters.get('status')) || '',
    type: '', recipient: '', first: '', last: '',
  }))
  const [page, setPage] = useState(1)
  const request = useConfirmationNotifications(filters, search)
  const { data, status } = request
  const pagination = paginateItems(data?.rows || [], page, 10)
  useEffect(() => { document.title = 'Konfirmasi Jadwal | Sunar Sanggita Music' }, [])
  function change(key, value) { setFilters(previous => ({ ...previous, [key]: value })); setPage(1) }
  function changePeriod(value) {
    setPeriod(value)
    if (value !== 'custom') {
      const { first, last } = reminderFilters({ period: value }, scheduleDate())
      setFilters(previous => ({ ...previous, first, last }))
    }
    setPage(1)
  }
  return <div className="confirmation-page">
    <AdminHeader today={scheduleDate()} title="Konfirmasi Jadwal" breadcrumb="Konfirmasi Jadwal" subtitle="Riwayat pemberitahuan jadwal baru dan perubahan jadwal" />
    <NotificationStats data={data} loading={status === 'loading'} />
    <section className="confirmation-table-card" aria-labelledby="confirmation-history-title">
      <NotificationFilters prefix="confirmation" title="Riwayat Konfirmasi Jadwal" titleId="confirmation-history-title"
        search={search} onSearchChange={value => { setSearch(value); setPage(1) }} filters={filters} onChange={change}
        period={period} onPeriodChange={changePeriod} first={filters.first} last={filters.last} loading={status === 'loading'} onRefresh={request.retry} />
      <div aria-busy={status === 'loading'}>
        {status === 'loading' ? <><p className="confirmation-state" role="status"><LoadingSpinner />Memuat pemberitahuan...</p><SkeletonTable columns={6} /></> :
          status === 'error' ? <div className="data-load-error" role="alert"><p>{request.error}</p><Button variant="outline" onClick={request.retry}>Coba Lagi</Button></div> : <>
            {data.truncated && <p className="confirmation-state" role="status">Menampilkan {data.rows.length} dari {data.matching} pesan. Persempit periode atau pencarian untuk melihat pesan lainnya.</p>}
            {data.namesIncomplete && <p className="confirmation-state" role="status">Sebagian nama pengajar belum dimuat. Gunakan Muat Ulang untuk mencoba lagi.</p>}
            <ConfirmationTable embedded pagination={pagination} matching={data.matching} onPageChange={setPage} />
            <details className="confirmation-help"><summary>Tentang riwayat pesan</summary><p>Daftar dibatasi 100 pesan per jenis. Ringkasan menghitung seluruh pesan yang sesuai. Persempit periode atau pencarian untuk melihat lainnya.</p><p>Kanal Internal atau WhatsApp mengikuti catatan pesan, bukan jawaban siswa. Rincian memakai data terkini; pesan lama tetap tersedia meskipun sesi dibatalkan.</p></details>
          </>}
      </div>
    </section>
  </div>
}
