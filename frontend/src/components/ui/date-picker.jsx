import { useRef, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import SelectControl from './select-control'
import { scheduleDate, shiftScheduleDate, validScheduleDate } from '@/utils/scheduleDates'
import './controls.css'

const monthNames = Array.from({ length: 12 }, (_, n) => new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, n, 1))))
const dayLabel = date => new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'Asia/Makassar' }).format(new Date(`${date}T12:00:00+08:00`))
export default function DatePicker({ value, onChange, min, max, ...props }) {
  const [open, setOpen] = useState(false)
  const date = validScheduleDate(value) ? value : scheduleDate()
  return <Popover.Root modal open={open} onOpenChange={setOpen}>
    <Popover.Trigger asChild><button {...props} type="button" value={value} className={`app-control app-date-control ${props.className || ''}`}><span className="app-control-leading"><Calendar size={20} aria-hidden="true" /></span><span>{validScheduleDate(value) ? value.split('-').reverse().join('/') : 'Pilih tanggal'}</span><ChevronDown size={18} className="app-control-chevron" aria-hidden="true" /></button></Popover.Trigger>
    <Popover.Portal>{open && <CalendarPanel key={date} date={date} selected={value} min={min} max={max} onSelect={next => { onChange?.({ target: { value: next, name: props.name } }); setOpen(false) }} />}</Popover.Portal>
  </Popover.Root>
}
function CalendarPanel({ date, selected, min, max, onSelect }) {
  const [month, setMonth] = useState(date.slice(0, 7)), [focused, setFocused] = useState(date)
  const root = useRef(null)
  const [year, monthNumber] = month.split('-').map(Number)
  const first = `${month}-01`, count = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const offset = (new Date(`${first}T12:00:00+08:00`).getUTCDay() + 6) % 7
  const allowed = next => (!min || next >= min) && (!max || next <= max)
  function moveMonth(delta) { const next = new Date(Date.UTC(year, monthNumber - 1 + delta, 1)); setMonth(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`) }
  function focusDay(next) { if (!allowed(next)) return; setMonth(next.slice(0, 7)); setFocused(next); requestAnimationFrame(() => root.current?.querySelector(`[data-date="${next}"]`)?.focus()) }
  return <Popover.Content ref={root} className="app-calendar-popup" sideOffset={5} collisionPadding={12} aria-label="Pilih tanggal" onOpenAutoFocus={event => { event.preventDefault(); (root.current?.querySelector(`[data-date="${focused}"]:not(:disabled)`) || root.current?.querySelector('button:not(:disabled)'))?.focus() }}>
    <div className="app-calendar-nav"><button type="button" aria-label="Bulan sebelumnya" onClick={() => moveMonth(-1)}><ChevronLeft size={19} aria-hidden="true" /></button><span aria-live="polite">{monthNames[monthNumber - 1]} {year}</span><button type="button" aria-label="Bulan berikutnya" onClick={() => moveMonth(1)}><ChevronRight size={19} aria-hidden="true" /></button></div>
    <div className="app-calendar-selects"><SelectControl aria-label="Bulan" value={String(monthNumber)} onChange={event => setMonth(`${year}-${String(event.target.value).padStart(2, '0')}`)}>{monthNames.map((name, n) => <option key={name} value={String(n + 1)}>{name}</option>)}</SelectControl><SelectControl aria-label="Tahun" value={String(year)} onChange={event => setMonth(`${event.target.value}-${String(monthNumber).padStart(2, '0')}`)}>{Array.from({ length: 201 }, (_, n) => year - 100 + n).filter(n => n >= 1 && n <= 9999).map(n => <option key={n} value={String(n)}>{n}</option>)}</SelectControl></div>
    <table className="app-calendar-grid" aria-label={`${monthNames[monthNumber - 1]} ${year}`}><thead><tr>{['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(day => <th key={day} scope="col">{day}</th>)}</tr></thead><tbody>{Array.from({ length: Math.ceil((offset + count) / 7) }, (_, week) => <tr key={week}>{Array.from({ length: 7 }, (_, index) => { const day = week * 7 + index - offset + 1, current = `${month}-${String(day).padStart(2, '0')}`; return <td key={index}>{day > 0 && day <= count && <button type="button" data-date={current} aria-label={dayLabel(current)} aria-pressed={current === selected} aria-current={current === scheduleDate() ? 'date' : undefined} tabIndex={current === focused || focused.slice(0, 7) !== month && day === 1 ? 0 : -1} disabled={!allowed(current)} onFocus={() => setFocused(current)} onClick={() => onSelect(current)} onKeyDown={event => { const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]; if (delta) { event.preventDefault(); focusDay(shiftScheduleDate(current, delta)) } if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); focusDay(`${month}-${event.key === 'Home' ? '01' : count}`) } if (event.key === 'PageDown' || event.key === 'PageUp') { event.preventDefault(); const next = new Date(Date.UTC(year, monthNumber - 1 + (event.key === 'PageDown' ? 1 : -1), 1)); const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate(); focusDay(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`) } }}>{day}</button>}</td> })}</tr>)}</tbody></table>
  </Popover.Content>
}
