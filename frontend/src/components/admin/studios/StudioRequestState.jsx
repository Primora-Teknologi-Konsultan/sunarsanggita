import LoadingSpinner from '@/components/common/LoadingSpinner'
import { Button } from '@/components/ui/button'

export default function StudioRequestState({ request, label = 'data', onRetry }) {
  if (request.status === 'loading') return <p className="student-placeholder" role="status"><LoadingSpinner /> Memuat {label}...</p>
  if (request.status === 'error') return <div className="data-load-error" role="alert"><p>Data {label} belum berhasil dimuat. {request.error}</p><Button className="student-add" aria-label={`Coba lagi memuat ${label}`} onClick={onRetry || (() => request.load())}>Coba Lagi</Button></div>
  return null
}
