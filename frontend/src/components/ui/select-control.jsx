import { Children, isValidElement, useId, useRef, useState } from 'react'
import * as Select from '@radix-ui/react-select'
import * as Popover from '@radix-ui/react-popover'
import { Check, ChevronDown, Search } from 'lucide-react'
import './controls.css'

function choices(children) {
  return Children.toArray(children).flatMap(child => !isValidElement(child) ? [] : child.type === 'option' ? [{ value: String(child.props.value ?? child.props.children), label: child.props.children, disabled: child.props.disabled }] : choices(child.props.children))
}
export default function SelectControl({ children, value = '', onChange, name, searchable, ...props }) {
  const options = choices(children), selected = options.find(row => row.value === String(value))
  const search = searchable ?? /student|teacher|guardian/i.test(name || props.id || '')
  if (search) return <SearchSelect {...props} name={name} value={String(value)} options={options} selected={selected} onChange={onChange} />
  const encode = val => val === '' ? '__sunar_empty__' : val
  return <Select.Root value={encode(String(value))} onValueChange={val => onChange?.({ target: { value: val === '__sunar_empty__' ? '' : val, name } })} disabled={props.disabled} required={props.required}>
    <Select.Trigger {...props} name={name} value={value} className={`app-control ${props.className || ''}`}><Select.Value>{selected?.label || 'Pilih pilihan'}</Select.Value><Select.Icon asChild><ChevronDown className="app-control-chevron" size={18} aria-hidden="true" /></Select.Icon></Select.Trigger>
    <Select.Portal><Select.Content position="popper" sideOffset={5} collisionPadding={12} className="app-select-popup"><Select.ScrollUpButton className="app-select-scroll">↑</Select.ScrollUpButton><Select.Viewport>{options.map(row => <Select.Item key={row.value} data-value={row.value} value={encode(row.value)} disabled={row.disabled} className="app-select-option"><Select.ItemText>{row.label}</Select.ItemText><Select.ItemIndicator><Check size={16} aria-hidden="true" /></Select.ItemIndicator></Select.Item>)}</Select.Viewport><Select.ScrollDownButton className="app-select-scroll">↓</Select.ScrollDownButton></Select.Content></Select.Portal>
  </Select.Root>
}

function SearchSelect({ options, selected, value, onChange, name, ...props }) {
  const [open, setOpen] = useState(false), [query, setQuery] = useState(''), [active, setActive] = useState(0)
  const id = useId(), input = useRef(null)
  const filtered = options.filter(row => String(row.label).toLocaleLowerCase('id-ID').includes(query.toLocaleLowerCase('id-ID')))
  const index = Math.min(active, Math.max(0, filtered.length - 1))
  function choose(row) { if (!row || row.disabled) return; onChange?.({ target: { value: row.value, name } }); setOpen(false) }
  function move(direction) { let n = index; for (let i = 0; i < filtered.length; i++) { n = (n + direction + filtered.length) % filtered.length; if (!filtered[n].disabled) { setActive(n); document.getElementById(`${id}-${n}`)?.scrollIntoView({ block: 'nearest' }); break } } }
  return <Popover.Root modal open={open} onOpenChange={next => { setOpen(next); if (next) { setQuery(''); setActive(0) } }}>
    <Popover.Trigger asChild><button {...props} type="button" name={name} value={value} className={`app-control ${props.className || ''}`} role="combobox" aria-required={props.required || undefined} aria-expanded={open} aria-controls={`${id}-list`} aria-haspopup="listbox" onKeyDown={event => { props.onKeyDown?.(event); if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setQuery(''); setActive(0); setOpen(true) } }}><span>{selected?.label || 'Pilih pilihan'}</span><ChevronDown className="app-control-chevron" size={18} aria-hidden="true" /></button></Popover.Trigger>
    <Popover.Portal><Popover.Content sideOffset={5} collisionPadding={12} className="app-combo-popup" onOpenAutoFocus={event => { event.preventDefault(); input.current?.focus() }}>
      <div className="app-combo-search"><Search size={18} aria-hidden="true" /><input ref={input} aria-label="Cari pilihan" role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={filtered[index] ? `${id}-${index}` : undefined} value={query} onChange={event => { setQuery(event.target.value); setActive(0) }} onKeyDown={event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); move(event.key === 'ArrowDown' ? 1 : -1) } if (event.key === 'Enter') { event.preventDefault(); choose(filtered[index]) } if (event.key === 'Home' && !query) { event.preventDefault(); setActive(0) } if (event.key === 'End' && !query) { event.preventDefault(); setActive(filtered.length - 1) } }} /></div>
      <div role="listbox" id={`${id}-list`} aria-label="Pilihan tersedia" className="app-combo-options">{filtered.map((row, n) => <button type="button" tabIndex={-1} role="option" data-value={row.value} id={`${id}-${n}`} key={row.value} aria-selected={row.value === value} disabled={row.disabled} className={`app-select-option ${n === index ? 'app-option-active' : ''}`} onClick={() => choose(row)}>{row.label}{row.value === value && <Check size={16} aria-hidden="true" />}</button>)}{!filtered.length && <p role="status">Tidak ada pilihan yang sesuai.</p>}</div>
    </Popover.Content></Popover.Portal>
  </Popover.Root>
}
