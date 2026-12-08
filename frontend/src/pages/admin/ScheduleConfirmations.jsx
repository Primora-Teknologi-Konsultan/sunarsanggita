import SelectControl from '@/components/ui/select-control'
import { useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { ChevronDown, CircleAlert, CircleCheck, Clock, Search } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import ConfirmationTable from '@/components/admin/confirmations/ConfirmationTable'
import { Input } from '@/components/ui/input'
import { useAdminData } from '@/hooks/useAdminData'
import { confirmationCounts, confirmationStatuses, filterConfirmations } from '@/utils/confirmations'
import { paginateItems } from '@/utils/pagination'
import './scheduleConfirmations.css'

const cards = [
  { status: 'Terkirim', tone: 'sent', icon: CircleCheck },
  { status: 'Menunggu', tone: 'waiting', icon: Clock },
  { status: 'Gagal', tone: 'failed', icon: CircleAlert },
]

export default function ScheduleConfirmations() {
  const { today, confirmations } = useAdminData()
  const [routeFilters] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(() => routeFilters.get('status') === 'Gagal' ? 'Gagal' : '')
  const [page, setPage] = useState(1)
  useEffect(() => { document.title = 'Konfirmasi Jadwal | Sunar Sanggita Music' }, [])
  const counts = confirmationCounts(confirmations)
  const pagination = paginateItems(filterConfirmations(confirmations, search, status), page, 10)
  return <div className="confirmation-page">
    <AdminHeader today={today} title="Konfirmasi Jadwal" breadcrumb="Konfirmasi Jadwal" subtitle="Riwayat pemberitahuan jadwal baru dan perubahan jadwal" />
    <div className="confirmation-stats">{cards.map(({ status: label, tone, icon: Icon }) => <article className={`confirmation-stat confirmation-${tone}`} key={label} aria-label={`${label}: ${counts[label]} pesan`}>
      <Icon size={52} strokeWidth={1.6} aria-hidden="true" /><div><h2>{label}</h2><strong>{counts[label]}</strong></div>
    </article>)}</div>
    <p className="confirmation-simulation">Status pengiriman masih merupakan simulasi frontend. Tidak ada pesan yang dikirim.</p>
    <div className="confirmation-toolbar">
      <div className="confirmation-search"><label className="sr-only" htmlFor="confirmation-search">Cari nama siswa</label><Search size={18} aria-hidden="true" />
        <Input type="search" id="confirmation-search" placeholder="Cari nama siswa..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
      </div>
      <div className="confirmation-filter"><label className="sr-only" htmlFor="confirmation-status">Filter status pengiriman</label>
        <SelectControl id="confirmation-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">Semua Status</option>{confirmationStatuses.map((label) => <option key={label}>{label}</option>)}</SelectControl><ChevronDown size={18} aria-hidden="true" />
      </div>
    </div>
    <ConfirmationTable pagination={pagination} hasHistory={confirmations.length > 0} onPageChange={setPage} />
  </div>
}
