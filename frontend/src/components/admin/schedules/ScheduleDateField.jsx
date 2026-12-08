
import DatePicker from '@/components/ui/date-picker'

export default function ScheduleDateField({ name, label, value, onChange, error, help, disabled, min }) {
  const id = `new-schedule-${name}`
  return <div className="schedule-form-field"><label htmlFor={id}>{label}<span className="schedule-required" aria-hidden="true">*</span></label>
    <DatePicker id={id} name={name}  value={value} required min={min} disabled={disabled} onChange={event => onChange(name, event.target.value)} aria-invalid={Boolean(error)} aria-describedby={help || error ? [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') : undefined} />
    {help && <p id={`${id}-help`} className="schedule-field-help">{help}</p>}{error && <p id={`${id}-error`} className="schedule-form-error" role="alert">{error}</p>}
  </div>
}
