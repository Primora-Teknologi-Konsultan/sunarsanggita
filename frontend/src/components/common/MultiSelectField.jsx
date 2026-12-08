import { useEffect, useRef, useState } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import './multiSelectField.css'

export default function MultiSelectField({ name, label, placeholder, icon: Icon, options, value, onChange, error, disabled = false }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const id = `multi-select-${name}`
  // String options lama tetap didukung; API memakai {value: UUID, label: nama}.
  const choices = options.map((option) => typeof option === 'string' ? { value: option, label: option } : option)
  const optionLabel = (selected) => choices.find((option) => option.value === selected)?.label || selected
  useEffect(() => {
    if (!open) return
    const closeOutside = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open])
  function toggle(option) {
    if (disabled) return
    onChange(name, value.includes(option) ? value.filter((item) => item !== option) : [...value, option])
  }
  return <div ref={rootRef} className="schedule-form-field multi-select-field" onKeyDown={(event) => {
    if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); triggerRef.current?.focus() }
    if (!disabled && event.key === 'ArrowDown' && event.target === triggerRef.current) { event.preventDefault(); setOpen(true) }
  }}>
    <label htmlFor={id}>{label}<span className="schedule-required" aria-hidden="true">*</span></label>
    <div className="multi-select-box">
      <span className="multi-select-icon"><Icon size={20} aria-hidden="true" /></span>
      <Button ref={triggerRef} id={id} name={name} className="multi-select-trigger" disabled={disabled} aria-expanded={open && !disabled} aria-controls={`${id}-options`}
        aria-invalid={Boolean(error)} aria-describedby={`${id}-selection${error ? ` ${id}-error` : ''}`} onClick={() => setOpen(!open)}>
        <span>{value.length ? `${value.length} pilihan` : placeholder}</span><ChevronDown size={19} aria-hidden="true" />
      </Button>
      {value.length > 0 && <ul className="multi-select-chips" aria-label={`${label} terpilih`}>{value.map((option) => <li key={option}>{optionLabel(option)}
        <Button disabled={disabled} aria-label={`Hapus ${optionLabel(option)} dari ${label}`} onClick={() => { toggle(option); triggerRef.current?.focus() }}><X size={13} aria-hidden="true" /></Button>
      </li>)}</ul>}
    </div>
    <span id={`${id}-selection`} className="sr-only" role="status">{value.length ? `Dipilih: ${value.map(optionLabel).join(', ')}.` : 'Belum ada pilihan.'}</span>
    <div id={`${id}-options`} hidden={!open || disabled} className="multi-select-options" role="group" aria-label={`Pilihan ${label}`}>
      {choices.map((option) => <label key={option.value}><input type="checkbox" disabled={disabled || option.disabled} checked={value.includes(option.value)} onChange={() => toggle(option.value)} /><span>{option.label}</span></label>)}
    </div>
    {error && <p id={`${id}-error`} className="schedule-form-error">{error}</p>}
  </div>
}
