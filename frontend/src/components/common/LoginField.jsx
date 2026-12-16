import { Input } from '@/components/ui/input'

export default function LoginField({ id, label, error, helper, children, ...props }) {
  return (
    <div>
      <label className="sr-only" htmlFor={id}>{label}</label>
      <div className="login-field">
        <Input id={id} className="login-input" aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : helper ? `${id}-help` : undefined} {...props} />
        {children}
      </div>
      {helper && <p className="login-help" id={`${id}-help`}>{helper}</p>}
      {error && <p className="login-error" id={`${id}-error`}>{error}</p>}
    </div>
  )
}
