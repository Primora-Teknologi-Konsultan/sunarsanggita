import SelectControl from '@/components/ui/select-control'
import { useEffect, useRef } from 'react'
import { ChevronDown, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const weekdays = [{ value: 1, label: 'Senin' }, { value: 2, label: 'Selasa' }, { value: 3, label: 'Rabu' }, { value: 4, label: 'Kamis' }, { value: 5, label: 'Jumat' }, { value: 6, label: 'Sabtu' }, { value: 0, label: 'Minggu' }]
function FilterSelect({ id, label, value, options, onChange }) {
  return <div className="lesson-select"><label htmlFor={id} className="sr-only">{label}</label><SelectControl id={id} value={value} onChange={(event) => onChange(event.target.value)}>
    <option value="">{label}</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
  </SelectControl><ChevronDown size={19} aria-hidden="true" /></div>
}
export default function ScheduleFilters({ filters, teachers, studios, instruments, onChange, onAdd, addButtonRef }) {
  const daysRef = useRef(null)
  useEffect(() => {
    const list = daysRef.current, active = list?.querySelector('[aria-pressed="true"]')
    if (list && active && list.scrollWidth > list.clientWidth) list.scrollLeft = active.offsetLeft - list.offsetLeft - (list.clientWidth - active.offsetWidth) / 2
  }, [filters.day])
  return <>
    <div className="lesson-toolbar"><div ref={daysRef} className="lesson-weekdays" role="group" aria-label="Filter hari jadwal">
      {weekdays.map((day) => <Button key={day.value} aria-pressed={filters.day === day.value} onClick={() => onChange('day', day.value)}>{day.label}</Button>)}
    </div><Button ref={addButtonRef} className="lesson-add-button" aria-haspopup="dialog" onClick={onAdd}><Plus size={20} aria-hidden="true" />Tambah Jadwal Baru</Button></div>
    <div className="lesson-filters">
      <FilterSelect id="lesson-studio" label="Semua Studio" options={[...studios, { value: 'Visit', label: 'Visit' }]} value={filters.studio} onChange={(value) => onChange('studio', value)} />
      <FilterSelect id="lesson-instrument" label="Semua Instrumen" options={instruments} value={filters.instrument} onChange={(value) => onChange('instrument', value)} />
      <FilterSelect id="lesson-teacher" label="Semua Pengajar" options={teachers} value={filters.teacher} onChange={(value) => onChange('teacher', value)} />
      <div className="lesson-search"><label htmlFor="lesson-search" className="sr-only">Cari nama siswa atau pengajar</label><Search size={20} aria-hidden="true" /><Input id="lesson-search" type="search" placeholder="Cari nama siswa atau pengajar..." value={filters.search} onChange={(event) => onChange('search', event.target.value)} /></div>
    </div>
  </>
}
