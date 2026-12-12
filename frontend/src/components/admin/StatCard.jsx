import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function StatCard({ icon: Icon, value, label, tone, to, children, busy = false }) {
  return (
    <article className={`admin-stat stat-${tone}`} aria-label={`${label}: ${value}`} aria-busy={busy || undefined}>
      <Icon className="stat-icon" size={29} aria-hidden="true" />
      <strong>{value}</strong><p>{label}</p>
      {children}
      {to && <Link to={to} className="stat-arrow" aria-label={`Lihat ${label}`}><ChevronRight size={22} aria-hidden="true" /></Link>}
    </article>
  )
}
