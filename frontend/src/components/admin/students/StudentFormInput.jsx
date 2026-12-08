import { Input } from '@/components/ui/input'

export default function StudentFormInput({ name, label, icon: Icon, error, helperText, required = true, ...props }) {
  const id = `new-student-${name}`
  return <div className="schedule-form-field">
    <label htmlFor={id}>{label}{required && <span className="schedule-required" aria-hidden="true">*</span>}</label>
    <div className="student-form-input">
      <span className="schedule-form-icon"><Icon size={20} aria-hidden="true" /></span>
      <Input id={id} name={name} required={required} aria-invalid={Boolean(error)} aria-describedby={[helperText && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined} {...props} />
    </div>
    {helperText && <p className="studio-capacity-help" id={`${id}-help`}>{helperText}</p>}
    {error && <p className="schedule-form-error" id={`${id}-error`}>{error}</p>}
  </div>
}
