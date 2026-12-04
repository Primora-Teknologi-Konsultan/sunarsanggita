import { User } from 'lucide-react'
import '../admin/students/detailStudentDialog.css'

export default function IdentityCard({ name, identifier, subtitle, icon: Icon = User }) {
  const heading = <h3>{name}</h3>
  return <div className="student-identity-card">
    <span className="student-detail-avatar" aria-hidden="true"><Icon size={55} fill={Icon === User ? 'currentColor' : 'none'} strokeWidth={1.5} /></span>
    {identifier || subtitle ? <div className="identity-card-text">{heading}{identifier && <p className="identity-card-identifier">{identifier}</p>}{subtitle && <p className="identity-card-subtitle">{subtitle}</p>}</div> : heading}
  </div>
}
