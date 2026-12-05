import { Link } from 'react-router-dom'
import { CalendarDays, ChevronRight } from 'lucide-react'
import { formatDate } from '@/utils/dates'

export default function AdminHeader({ today, title, subtitle, welcome, breadcrumb }) {
  return (
    <header className="admin-dashboard-header">
      <div>
        {welcome && <p className="admin-welcome">{welcome}</p>}
        {breadcrumb && <nav aria-label="Breadcrumb" className="schedule-breadcrumb"><Link to="/admin/dashboard">Dashboard</Link><ChevronRight size={17} aria-hidden="true" /><span aria-current="page">{breadcrumb}</span></nav>}
        <h1 tabIndex={-1}>{title}</h1>
        <p className="admin-subtitle">{subtitle}</p>
      </div>
      <div className="admin-header-meta"><time dateTime={today}><CalendarDays size={18} aria-hidden="true" />{formatDate(today, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</time><span className="admin-role-badge">Admin</span></div>
    </header>
  )
}
