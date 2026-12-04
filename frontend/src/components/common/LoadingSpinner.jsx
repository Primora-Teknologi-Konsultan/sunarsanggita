import { LoaderCircle } from 'lucide-react'

export default function LoadingSpinner({ size = 20, className = '' }) {
  return <LoaderCircle size={size} className={`loading-spinner ${className}`} aria-hidden="true" />
}
