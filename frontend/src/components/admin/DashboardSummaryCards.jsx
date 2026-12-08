import SelectControl from '@/components/ui/select-control'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CalendarDays, ChartNoAxesColumnIncreasing, ChevronRight, CircleAlert, Send, TriangleAlert } from 'lucide-react'
import DashboardCard from './DashboardCard'
import { formatDate } from '@/utils/dates'
import { formatReminderTime } from '@/utils/reminders'
import StatusBadge from './StatusBadge'
import '@/pages/admin/scheduleConfirmations.css'
import '@/pages/admin/reminders.css'

export function UrgentCard({ items }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <DashboardCard id="urgent-title" title="Hal Urgent" icon={CircleAlert} className="urgent-card">
      <button aria-expanded={expanded} className="admin-card-link urgent-expand" onClick={() => setExpanded(!expanded)}>{expanded ? "Ringkas" : "Lihat Semua"}</button>
      {!items.length && <p className="capacity-slot">Tidak ada hal urgent saat ini.</p>}
      <ul className="urgent-list">{(expanded ? items : items.slice(0, 2)).map((item) => {
        const Icon = item.tone === 'warning' || item.tone === 'danger' ? TriangleAlert : CalendarDays
        return <li key={item.id}><Link to={item.to} className={`urgent-item urgent-${item.tone}`}>
          <span className="urgent-icon"><Icon size={22} aria-hidden="true" /></span>
          <div><h3>{item.title}</h3><p>{item.description}</p></div><ChevronRight className="urgent-chevron" size={18} aria-hidden="true" />
        </Link></li>
      })}</ul>
    </DashboardCard>
  )
}


export function ReminderCard({ items }) {
  return (
    <DashboardCard id="reminder-title" title="Riwayat Pengingat" icon={Bell} to="/admin/pengingat">
      {!items.length && <p className="capacity-slot">Belum ada pengingat.</p>}
      <ul className="reminder-list">{items.map((item) => <li key={item.id}>
        <span className="reminder-icon"><Send size={21} aria-hidden="true" /></span>
        <div><h3>Pengingat kepada {item.recipientType === 'Pengajar' ? `pengajar ${item.recipientName} (siswa ${item.studentName})` : `orang tua ${item.studentName}`}</h3><p><time dateTime={item.scheduledAt}>{formatReminderTime(item.scheduledAt)}</time></p></div>
        <StatusBadge status={item.status} />
      </li>)}</ul>
    </DashboardCard>
  )
}

export function StudioCapacityCard({ studios, slot, slots, today, onSlotChange }) {
  return (
    <DashboardCard id="studio-title" title="Kapasitas Studio" icon={ChartNoAxesColumnIncreasing} to={`/admin/jadwal-les?date=${today}`} action="Lihat Detail" className="capacity-card">
      <div className="capacity-slot">{formatDate(today, { day: "numeric", month: "short", year: "numeric" })} WITA | <label htmlFor="dashboard-slot">Slot </label><SelectControl id="dashboard-slot" value={slot} onChange={(event) => onSlotChange(event.target.value)} disabled={!slots.length}>{slots.length ? slots.map((value) => <option key={value}>{value}</option>) : <option value="">Belum ada slot jadwal</option>}</SelectControl></div>
      <ul className="capacity-list">{studios.map((studio) => {
        const full = studio.used >= studio.capacity
        const near = !full && studio.used / studio.capacity >= .8
        return <li key={studio.id}>
          <span>{studio.name}</span>
          <progress value={Math.min(studio.used, studio.capacity)} max={studio.capacity} aria-label={`Kapasitas ${studio.name}: ${studio.used} dari ${studio.capacity}`} />
          <strong>{studio.used} / {studio.capacity}</strong>
          <span title={studio.status} className={`capacity-dot${full ? ' is-full' : near ? ' is-near' : ''}`}><span className="sr-only">{studio.status}</span></span>
        </li>
      })}</ul>
    </DashboardCard>
  )
}
