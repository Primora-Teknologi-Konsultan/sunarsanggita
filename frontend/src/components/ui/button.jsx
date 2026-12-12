import { cn } from '@/lib/utils'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import './button.css'

export function Button({ className, type = 'button', loading = false, loadingText, disabled, children, variant, ...props }) {
  return <button type={type} data-variant={variant} className={cn('inline-flex items-center justify-center disabled:cursor-wait disabled:opacity-70', variant && ['default', 'outline', 'destructive'].includes(variant) && ('ui-button ui-button-' + variant), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
    {loadingText ? <span className="button-loading-layout"><span className={loading ? 'button-label-hidden' : ''} aria-hidden={loading || undefined}>{children}</span><span className={`button-loading-content${!loading ? ' button-label-hidden' : ''}`} aria-hidden={!loading || undefined}><LoadingSpinner size={18} />{loadingText}</span></span> : children}
  </button>
}
