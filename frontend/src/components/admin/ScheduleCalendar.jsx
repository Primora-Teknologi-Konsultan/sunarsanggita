import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import DashboardCard from './DashboardCard'
import DashboardRequestState from './DashboardRequestState'
import { Button } from '@/components/ui/button'
import { dashboardDate, shiftDashboardMonth } from '@/utils/dashboardApi'

const weekdays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
export default function ScheduleCalendar({ today, selectedDate, onSelect, schedules, month, onMonthChange, request }) {
  const [year, number] = month.split('-').map(Number)
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate()
  const offset = new Date(Date.UTC(year, number - 1, 1)).getUTCDay()
  const scheduledDates = new Set(schedules.map(slot => slot.date))
  return <DashboardCard id="calendar-title" title="Kalender Jadwal" icon={CalendarDays} className="calendar-card">
    <div className="calendar-month-nav">
      <Button aria-label="Bulan sebelumnya" onClick={() => onMonthChange(shiftDashboardMonth(month, -1))}><ChevronLeft size={19} aria-hidden="true" /></Button>
      <h3 aria-live="polite">{dashboardDate(month+'-01', { month: 'long', year: 'numeric' })}</h3>
      <Button aria-label="Bulan berikutnya" onClick={() => onMonthChange(shiftDashboardMonth(month, 1))}><ChevronRight size={19} aria-hidden="true" /></Button>
    </div>
    <DashboardRequestState request={request} label="indikator kalender" />
    <div className="calendar-grid" role="group" aria-label="Pilih tanggal jadwal" aria-busy={request.status === 'loading'}>
      {weekdays.map(day => <span className="calendar-weekday" key={day} aria-hidden="true">{day}</span>)}
      {Array.from({ length: offset }, (_, i) => <span key={'blank-'+i} />)}
      {Array.from({ length: count }, (_, i) => {
        const date = month+'-'+String(i + 1).padStart(2, '0')
        const hasSchedule = request.status === 'success' && scheduledDates.has(date)
        return <Button key={date} className={`calendar-day${hasSchedule ? ' has-schedule' : ''}`} aria-pressed={date === selectedDate} aria-current={date === today ? 'date' : undefined}
          aria-label={`${dashboardDate(date, { dateStyle: 'full' })}${hasSchedule ? ', ada jadwal' : request.status !== 'success' ? ', informasi jadwal belum tersedia' : ''}`} onClick={() => onSelect(date)}>{i + 1}</Button>
      })}
    </div>
  </DashboardCard>
}
