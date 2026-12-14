import { useEffect } from 'react'
import { useNotificationListFilters } from '@/hooks/useNotificationListFilters'
import AdminHeader from '@/components/admin/AdminHeader'
import ConfirmationTable from '@/components/admin/confirmations/ConfirmationTable'
import NotificationStats from '@/components/admin/confirmations/NotificationStats'
import NotificationFilters from '@/components/admin/confirmations/NotificationFilters'
import { Button } from '@/components/ui/button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import { SkeletonTable } from '@/components/common/DataLoadingBoundary'
import { useConfirmationNotifications } from '@/hooks/useConfirmationNotifications'
import { paginateItems } from '@/utils/pagination'
import './scheduleConfirmations.css'

export default function ScheduleConfirmations() {
  const { filters, today, query, search, changeSearch, change, page, setPage, emptyMessage } = useNotificationListFilters('lastWeek')
  const request = useConfirmationNotifications(query, search)
  const { data, status } = request
  const pagination = paginateItems(data?.rows || [], page, 10)
  useEffect(() => { document.title = 'Konfirmasi Jadwal | Sunar Sanggita Music' }, [])
  return <div className="confirmation-page">
    <AdminHeader today={today} title="Konfirmasi Jadwal" breadcrumb="Konfirmasi Jadwal" subtitle="Riwayat pemberitahuan jadwal baru dan perubahan jadwal" />
    <NotificationStats data={data} loading={status === 'loading'} />
    <section className="confirmation-table-card" aria-labelledby="confirmation-history-title">
      <NotificationFilters prefix="confirmation" title="Riwayat Konfirmasi Jadwal" titleId="confirmation-history-title"
        search={search} onSearchChange={changeSearch} filters={filters} onChange={change}
        period={filters.period} onPeriodChange={value => change('period', value)} first={filters.first} last={filters.last} loading={status === 'loading'} onRefresh={request.retry} />
      <div aria-busy={status === 'loading'}>
        {status === 'loading' ? <><p className="confirmation-state" role="status"><LoadingSpinner />Memuat pemberitahuan...</p><SkeletonTable columns={6} /></> :
          status === 'error' ? <div className="data-load-error" role="alert"><p>{request.error}</p><Button variant="outline" onClick={request.retry}>Coba Lagi</Button></div> : <>
            {data.truncated && <p className="confirmation-state" role="status">Menampilkan {data.rows.length} dari {data.matching} pesan. Persempit periode atau pencarian untuk melihat pesan lainnya.</p>}
            {data.namesIncomplete && <p className="confirmation-state" role="status">Sebagian nama pengajar belum dimuat. Gunakan Muat Ulang untuk mencoba lagi.</p>}
            <ConfirmationTable embedded pagination={pagination} matching={data.matching} onPageChange={setPage} emptyMessage={emptyMessage('pemberitahuan')} />
            <details className="confirmation-help"><summary>Tentang riwayat pesan</summary><p>Daftar dibatasi 100 pesan per jenis. Ringkasan menghitung seluruh pesan yang sesuai. Persempit periode atau pencarian untuk melihat lainnya.</p><p>Kanal Internal atau WhatsApp mengikuti catatan pesan, bukan jawaban siswa. Rincian memakai data terkini; pesan lama tetap tersedia meskipun sesi dibatalkan.</p></details>
          </>}
      </div>
    </section>
  </div>
}
