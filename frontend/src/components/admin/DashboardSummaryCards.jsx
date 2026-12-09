import SelectControl from '@/components/ui/select-control'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CalendarDays, ChartNoAxesColumnIncreasing, ChevronRight, CircleAlert, Send, TriangleAlert } from 'lucide-react'
import DashboardCard from './DashboardCard'
import DashboardRequestState from './DashboardRequestState'
import { dashboardCapacityRows, dashboardDate, dashboardIntervals } from '@/utils/dashboardApi'
import { formatScheduleTimestamp, shiftScheduleDate } from '@/utils/scheduleDates'
import { notificationStatusLabels } from '@/services/notifications'
import StatusBadge from './StatusBadge'
import '@/pages/admin/scheduleConfirmations.css'
import '@/pages/admin/reminders.css'

function NotificationSummary({ request, label }) {
  return <div className="dashboard-notification-summary"><strong>{label}</strong><DashboardRequestState request={request} label={label.toLowerCase()} />
    {request.status === 'success' && <p>{Object.entries(notificationStatusLabels).map(([key, text]) => `${text}: ${request.data.summary[key]}`).join(' · ')}</p>}
  </div>
}
export function UrgentCard({ items, confirmations, changes, reminders, capacity, today }) {
  const [expanded, setExpanded] = useState(false)
  const complete = [confirmations, changes, reminders, capacity].every(request => request.status === 'success')
  return <DashboardCard id="urgent-title" title="Perlu Perhatian" icon={CircleAlert} className="urgent-card">
    <button aria-expanded={expanded} className="admin-card-link urgent-expand" onClick={() => setExpanded(!expanded)}>{expanded ? 'Ringkas' : 'Lihat Semua'}</button>
    <p className="dashboard-meta">Pengiriman hari ini · {dashboardDate(today, { day: 'numeric', month: 'short', year: 'numeric' })} (WITA)</p>
    <NotificationSummary request={confirmations} label="Konfirmasi jadwal" /><NotificationSummary request={changes} label="Perubahan jadwal" />
    {!complete && <p className="dashboard-meta" role="status">Sebagian informasi belum dimuat. Periksa Pengingat dan Kapasitas Studio.</p>}
    {!items.length && complete && <p className="dashboard-meta">Belum ada yang perlu diperhatikan.</p>}
    <ul className="urgent-list">{(expanded ? items : items.slice(0, 2)).map(item => {
      const Icon = item.tone === 'warning' || item.tone === 'danger' ? TriangleAlert : CalendarDays
      return <li key={item.id}><Link to={item.to} className={`urgent-item urgent-${item.tone}`}><span className="urgent-icon"><Icon size={22} aria-hidden="true" /></span><div><h3>{item.title}</h3><p>{item.description}</p></div><ChevronRight className="urgent-chevron" size={18} aria-hidden="true" /></Link></li>
    })}</ul>
    <p className="dashboard-meta">Kapasitas Studio mengikuti jam yang dipilih.</p>
  </DashboardCard>
}
export function ReminderCard({ request, today }) {
  const items = request.status === 'success' ? request.data.items.slice(0, 3) : []
  return <DashboardCard id="reminder-title" title="Riwayat Pengingat" icon={Bell} to="/admin/pengingat">
    <p className="dashboard-meta">Hari ini · {dashboardDate(today, { day: 'numeric', month: 'short', year: 'numeric' })} (WITA)</p>
    <NotificationSummary request={request} label="Pengiriman pengingat" />
    {request.status === 'success' && <>
      {!items.length && <p className="dashboard-meta">Belum ada pengingat</p>}
      <ul className="reminder-list">{items.map(item => <li key={item.id}><span className="reminder-icon"><Send size={21} aria-hidden="true" /></span>
        <div><h3>Pengingat kepada {item.recipient}</h3><p><time dateTime={item.scheduledAt}>{formatScheduleTimestamp(item.scheduledAt)} WITA</time></p></div><StatusBadge status={item.status} />
      </li>)}</ul>
      {items.length > 0 && <><p className="dashboard-meta">{request.data.total} pengingat dijadwalkan hari ini.</p><details className="dashboard-help"><summary>Tentang daftar pengingat</summary><p>{request.data.truncated ? 'Daftar dibatasi 100 pengingat paling awal. ' : ''}Tiga pengingat ditampilkan berdasarkan waktu dijadwalkan, bukan aktivitas terbaru.</p></details></>}
    </>}
  </DashboardCard>
}
export function StudioCapacityCard({ request, slot, today, onSlotChange }) {
  const studios = request.status === 'success' ? dashboardCapacityRows(request.data) : []
  return <DashboardCard id="studio-title" title="Kapasitas Studio" icon={ChartNoAxesColumnIncreasing} to={`/admin/jadwal-les?date=${today}`} action="Lihat Detail" className="capacity-card">
    <div className="capacity-slot">{dashboardDate(today, { day: 'numeric', month: 'short', year: 'numeric' })} WITA | <label htmlFor="dashboard-slot">Jam </label>
      <SelectControl id="dashboard-slot" value={slot} onChange={event => onSlotChange(event.target.value)}>{dashboardIntervals.map(value => <option key={value} value={value}>{value}</option>)}</SelectControl>
    </div>
    <DashboardRequestState request={request} label="kapasitas studio" />
    {request.status === 'success' && <>
      <p className="dashboard-meta">{request.data.startTime}–{request.data.endTime} (WITA){request.data.endTime < request.data.startTime ? ` (berakhir ${dashboardDate(shiftScheduleDate(today, 1), { dateStyle: 'long' })})` : ''}.</p>
      {!studios.length && <p className="dashboard-meta">Belum ada studio aktif.</p>}
      <ul className="capacity-list">{studios.map(studio => <li key={studio.id}>
        <Link to={`/admin/jadwal-les?date=${today}&studio=${studio.id}`}>{studio.name}</Link>
        <progress value={Math.min(studio.used, studio.capacity)} max={studio.capacity} aria-label={`Kapasitas ${studio.name}: ${studio.used} dari ${studio.capacity}, tersedia ${studio.remaining}`} />
        <strong>{studio.used} / {studio.capacity}</strong><span title={studio.status} className={`capacity-dot${studio.used >= studio.capacity ? ' is-full' : studio.used / studio.capacity >= .8 ? ' is-near' : ''}`} aria-hidden="true" />
        <span className="dashboard-capacity-caption">{studio.status} · Tempat tersedia: {studio.remaining}</span>
      </li>)}</ul>
    </>}
  </DashboardCard>
}
