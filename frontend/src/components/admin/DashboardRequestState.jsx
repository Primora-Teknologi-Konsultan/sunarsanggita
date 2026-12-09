import LoadingSpinner from '@/components/common/LoadingSpinner'
import { Button } from '@/components/ui/button'

export default function DashboardRequestState({ request, label, children }) {
  if (request.status === 'loading') return <div className="dashboard-request-state" role="status"><p><LoadingSpinner /> Memuat {label}...</p>{children}</div>
  if (request.status === 'error') return <div className="dashboard-request-state dashboard-request-error" role="alert"><p>{request.error || `Informasi ${label} belum dapat dimuat.`}</p><Button className="dashboard-retry" onClick={request.retry} aria-label={`Coba lagi memuat ${label}`}>Coba Lagi</Button></div>
  return null
}
