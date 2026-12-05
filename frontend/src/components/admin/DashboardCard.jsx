import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

export default function DashboardCard({ id, title, icon: Icon, to, action = 'Lihat Semua', className = '', children }) {
  return (
    <section className={`dashboard-card ${className}`} aria-labelledby={id}>
      <header className="dashboard-card-header">
        <h2 id={id}><Icon size={21} aria-hidden="true" />{title}</h2>
        {to && <Link to={to} className="admin-card-link" aria-label={`${action}: ${title}`}>{action}<ArrowRight size={18} aria-hidden="true" /></Link>}
      </header>
      {children}
    </section>
  )
}
