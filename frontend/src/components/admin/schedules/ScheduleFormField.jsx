import SelectControl from '@/components/ui/select-control'
import { ChevronDown } from 'lucide-react'

export default function ScheduleFormField({ name, label, icon: Icon, placeholder, options, value, onChange, error, required = true, readOnly = false, hideReadOnlyChevron = false, ...props }) {
  const id = `new-schedule-${name}`
  return <div className="schedule-form-field">
    <label htmlFor={id}>{label}{required && <span className="schedule-required" aria-hidden="true">*</span>}</label>
    <div className={`schedule-form-select${readOnly && hideReadOnlyChevron ? ' schedule-form-readonly' : ''}`}>
      {Icon && <span className="schedule-form-icon"><Icon size={20} aria-hidden="true" /></span>}
      {readOnly ? <input id={id} name={name} value={value} readOnly placeholder={placeholder} aria-required={required}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props} /> : <SelectControl id={id} name={name} value={value} required={required} onChange={(event) => onChange(name, event.target.value)}
        aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props}>
        <option value="">{placeholder}</option>
        {options.map((option) => typeof option === 'string' ? <option key={option} value={option}>{option}</option> : <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </SelectControl>}
      {(!readOnly || !hideReadOnlyChevron) && <ChevronDown className="schedule-form-chevron" size={19} aria-hidden="true" />}
    </div>
    {error && <p id={`${id}-error`} className="schedule-form-error">{error}</p>}
  </div>
}
