import { schedulesOnDate } from '@/utils/dashboard'
import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import DashboardCard from './DashboardCard'
import { Button } from '@/components/ui/button'
import { formatDate, monthDays, shiftMonth } from '@/utils/dates'

const weekdays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

export default function ScheduleCalendar({ today, selectedDate, onSelect, schedules }) {
  const [visibleMonth, setVisibleMonth] = useState(selectedDate.slice(0, 7))
  const [previousSelection, setPreviousSelection] = useState(selectedDate)
  // Sinkronkan bulan saat tombol Hari Ini/Besok pada card jadwal digunakan.
  if (previousSelection !== selectedDate) {
    setPreviousSelection(selectedDate)
    setVisibleMonth(selectedDate.slice(0, 7))
  }
  const { count, offset, prefix } = monthDays(`${visibleMonth}-01`)
  return (
    <DashboardCard id="calendar-title" title="Kalender Jadwal" icon={CalendarDays} className="calendar-card">
      <div className="calendar-month-nav">
        <Button aria-label="Bulan sebelumnya" onClick={() => setVisibleMonth(shiftMonth(`${visibleMonth}-01`, -1).slice(0, 7))}><ChevronLeft size={19} aria-hidden="true" /></Button>
        <h3 aria-live="polite">{formatDate(`${visibleMonth}-01`, { month: 'long', year: 'numeric' })}</h3>
        <Button aria-label="Bulan berikutnya" onClick={() => setVisibleMonth(shiftMonth(`${visibleMonth}-01`, 1).slice(0, 7))}><ChevronRight size={19} aria-hidden="true" /></Button>
      </div>
      <div className="calendar-grid" role="group" aria-label="Pilih tanggal jadwal">
        {weekdays.map((day) => <span className="calendar-weekday" key={day} aria-hidden="true">{day}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const key = `${prefix}-${String(i + 1).padStart(2, '0')}`
          const hasSchedule = schedulesOnDate(schedules, key).length > 0
          return <Button key={key} className={`calendar-day${hasSchedule ? ' has-schedule' : ''}`} aria-pressed={key === selectedDate}
            aria-current={key === today ? 'date' : undefined}
            aria-label={`${formatDate(key, { dateStyle: 'full' })}${hasSchedule ? ', ada jadwal' : ''}`}
            onClick={() => onSelect(key)}>{i + 1}</Button>
        })}
      </div>
    </DashboardCard>
  )
}
