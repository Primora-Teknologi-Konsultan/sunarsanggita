import SelectControl from '@/components/ui/select-control'
import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Bell, Calendar, CalendarClock, ChevronDown, CircleCheck, CircleX, Search } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import Pagination from '@/components/admin/Pagination'
import StatusBadge from '@/components/admin/StatusBadge'
import { Input } from '@/components/ui/input'
import { useAdminData } from '@/hooks/useAdminData'
import { filterReminders, formatMeeting, formatReminderTime, reminderCounts, reminderStatuses } from '@/utils/reminders'
import { paginateItems } from '@/utils/pagination'
import './scheduleConfirmations.css'
import './reminders.css'

const cards = [['Terkirim', 'sent', CircleCheck], ['Terjadwal', 'scheduled', CalendarClock], ['Gagal', 'failed', CircleX]]
const periods = [['', 'Semua Periode'], ['today', 'Hari Ini'], ['tomorrow', 'Besok'], ['week', '7 Hari ke Depan'], ['month', 'Bulan Ini']]
export default function Reminders() {
  const { today, reminders, reminderIssues } = useAdminData()
  const [routeFilters] = useSearchParams()
  const [search, setSearch] = useState(''), [status, setStatus] = useState(() => routeFilters.get('status') === 'Gagal' ? 'Gagal' : ''), [period, setPeriod] = useState(''), [page, setPage] = useState(1)
  useEffect(() => { document.title = 'Pengingat | Sunar Sanggita Music' }, [])
  const counts = reminderCounts(reminders)
  const pagination = paginateItems(filterReminders(reminders, search, status, period), page, 10)
  const change = (setter) => (event) => { setter(event.target.value); setPage(1) }
  return <div className="reminder-page">
    <AdminHeader today={today} title="Pengingat" breadcrumb="Pengingat" subtitle="Pantau pengingat otomatis sesuai jadwal les." />
    <div className="confirmation-stats">{cards.map(([label, tone, Icon]) => <article key={label} className={`confirmation-stat confirmation-${tone}`} aria-label={`${label}: ${counts[label]} pesan`}><Icon size={52} strokeWidth={1.6} aria-hidden="true" /><div><h2>{label}</h2><strong>{counts[label]}</strong></div></article>)}</div>
    <p className="confirmation-simulation">Mode simulasi frontend — belum terhubung dengan layanan WhatsApp. Waktu pengingat dalam WITA.</p>
    {reminderIssues.length > 0 && <p className="confirmation-simulation" role="status">{reminderIssues.length} jadwal melewati batas pengingat H-1. Pengingat susulan belum dibuat; aturannya perlu ditentukan saat integrasi backend.</p>}
    <div className="confirmation-toolbar reminder-toolbar">
      <div className="confirmation-filter reminder-period"><Calendar size={18} aria-hidden="true" /><label className="sr-only" htmlFor="reminder-period">Filter periode waktu pengingat WITA</label><SelectControl id="reminder-period" value={period} onChange={change(setPeriod)}>{periods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SelectControl><ChevronDown size={18} aria-hidden="true" /></div>
      <div className="confirmation-filter"><label className="sr-only" htmlFor="reminder-status">Filter status pengingat</label><SelectControl id="reminder-status" value={status} onChange={change(setStatus)}><option value="">Semua Status</option>{reminderStatuses.map((label) => <option key={label}>{label}</option>)}</SelectControl><ChevronDown size={18} aria-hidden="true" /></div>
      <div className="confirmation-search"><label className="sr-only" htmlFor="reminder-search">Cari nama siswa</label><Search size={18} aria-hidden="true" /><Input id="reminder-search" type="search" placeholder="Cari nama siswa..." value={search} onChange={change(setSearch)} /></div>
    </div>
    <section className="confirmation-table-card" aria-labelledby="reminder-title"><h2 id="reminder-title">Daftar Pengingat</h2>
      <p role="status" className="sr-only">{pagination.total} pengingat ditemukan. Halaman {pagination.currentPage} dari {pagination.pageCount}.</p>
      <div className="confirmation-table-scroll" role="region" tabIndex={0} aria-label="Tabel pengingat, geser untuk kolom lainnya"><ResponsiveTable labels={["Siswa","Penerima","Jadwal Les","Waktu Pengingat","Status"]} className="confirmation-table reminder-table"><caption className="sr-only">Simulasi pengingat per penerima. Waktu pengingat adalah waktu rencana pengiriman dalam WITA, bukan waktu pengiriman aktual.</caption><thead><tr>{['SISWA', 'PENERIMA', 'JADWAL LES', 'WAKTU PENGINGAT', 'STATUS'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{pagination.rows.length ? pagination.rows.map((row) => <tr key={row.id}><th scope="row">{row.studentName}</th><td>{row.recipientType === 'Pengajar' ? `Pengajar ${row.recipientName}` : 'Orang tua'}</td><td>{formatMeeting(row)}</td><td><time dateTime={row.scheduledAt}>{formatReminderTime(row.scheduledAt)}</time></td><td><StatusBadge status={row.status} /></td></tr>) : <tr><td colSpan={5} className="confirmation-empty">{reminders.length ? 'Tidak ada pengingat yang sesuai dengan pencarian atau filter.' : <><Bell aria-hidden="true" /><h3>Belum ada pengingat</h3><p>Pengingat akan dibuat secara otomatis berdasarkan jadwal les yang terdaftar.</p></>}</td></tr>}</tbody>
      </ResponsiveTable></div><footer className="confirmation-footer"><p>Menampilkan {pagination.rows.length} dari {pagination.total} pengingat</p><Pagination page={pagination.currentPage} pageCount={pagination.pageCount} onChange={setPage} label="Pagination pengingat" /></footer>
    </section>
  </div>
}
