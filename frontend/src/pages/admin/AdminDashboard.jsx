import { useCallback, useEffect, useState } from 'react'
import { CalendarCheck, CalendarClock, Users } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import StatCard from '@/components/admin/StatCard'
import ScheduleCard from '@/components/admin/ScheduleCard'
import ScheduleCalendar from '@/components/admin/ScheduleCalendar'
import DashboardRequestState from '@/components/admin/DashboardRequestState'
import { ReminderCard, StudioCapacityCard, UrgentCard } from '@/components/admin/DashboardSummaryCards'
import { useDashboardResource } from '@/hooks/useDashboardResource'
import { createDashboardReader } from '@/services/dashboard'
import { scheduleDate, scheduleRange } from '@/utils/scheduleDates'
import { activeDashboardSlots, currentDashboardInterval, dashboardMonthRange, dashboardUrgentItems } from '@/utils/dashboardApi'
import './dashboardApi.css'

export default function AdminDashboard() {
  const today = scheduleDate()
  const [reader] = useState(createDashboardReader)
  const [selectedDate, setSelectedDate] = useState(today)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [instrument, setInstrument] = useState('')
  const [slot, setSlot] = useState(currentDashboardInterval)
  useEffect(() => { document.title = 'Dashboard Admin | Sunar Sanggita Music'; return () => reader.clear() }, [reader])
  const todayRequest = useDashboardResource('today:'+today, useCallback(options => reader.metadata(scheduleRange(today, 'day'), options), [reader, today]))
  const students = useDashboardResource('students:'+today, useCallback(options => reader.day(today, options), [reader, today]))
  const upcoming = useDashboardResource('upcoming:'+today, useCallback(options => reader.upcoming(today, options), [reader, today]))
  const calendar = useDashboardResource('month:'+month, useCallback(options => reader.metadata(dashboardMonthRange(month), options), [reader, month]))
  const otherDay = useDashboardResource('day:'+selectedDate, useCallback(options => selectedDate === today ? Promise.resolve(null) : reader.day(selectedDate, options), [reader, selectedDate, today]))
  const instruments = useDashboardResource('instruments', useCallback(options => reader.instruments(options), [reader]))
  const capacity = useDashboardResource('capacity:'+today+':'+slot, useCallback(options => reader.capacity(today, slot, options), [reader, today, slot]))
  const confirmations = useDashboardResource('confirmations:'+today, useCallback(options => reader.notifications('KONFIRMASI', today, options), [reader, today]))
  const changes = useDashboardResource('changes:'+today, useCallback(options => reader.notifications('PERUBAHAN_JADWAL', today, options), [reader, today]))
  const reminders = useDashboardResource('reminders:'+today, useCallback(options => reader.notifications('PENGINGAT', today, options), [reader, today]))
  const selected = selectedDate === today ? students : otherDay
  function selectDate(date) { setSelectedDate(date); setMonth(date.slice(0, 7)) }
  const statistics = [
    { id: 'today', label: 'Jadwal Hari Ini', icon: CalendarCheck, tone: 'green', value: todayRequest.status === 'success' ? activeDashboardSlots(todayRequest.data).length : '—', request: todayRequest, to: `/admin/jadwal-les?date=${today}` },
    { id: 'upcoming', label: 'Jadwal Mendatang', icon: CalendarClock, tone: 'orange', value: upcoming.status === 'success' ? upcoming.data.length : '—', request: upcoming, to: '/admin/jadwal-les?period=upcoming' },
    { id: 'students', label: 'Total Murid Hari Ini', icon: Users, tone: 'blue', value: students.status === 'success' && students.data.complete ? students.data.students : '—', request: students, to: `/admin/jadwal-les?date=${today}` },
  ]
  return <>
    <AdminHeader today={today} welcome="Selamat Datang" title="Admin Sunar Sanggita" subtitle="Kelola jadwal les, pantau kapasitas studio, dan pengiriman pengingat otomatis." />
    <div className="admin-stat-grid">{statistics.map(({ id, request, ...stat }) => <StatCard key={id} {...stat} busy={request.status === 'loading'}>
      <DashboardRequestState request={request} label={stat.label.toLowerCase()} />
      {id === 'students' && request.status === 'success' && !request.data.complete && <div className="dashboard-request-state" role="status"><p>Jumlah murid belum dapat dipastikan. Sebagian jadwal belum dimuat.</p><button className="dashboard-retry" onClick={request.retry}>Muat Ulang</button></div>}

    </StatCard>)}</div>
    <div className="admin-middle-grid">
      <ScheduleCard request={selected} instruments={instruments} schedules={selected.data?.rows || []} today={today} selectedDate={selectedDate} onDateChange={selectDate} instrument={instrument} onInstrumentChange={setInstrument} />
      <ScheduleCalendar today={today} selectedDate={selectedDate} onSelect={selectDate} month={month} onMonthChange={setMonth} request={calendar} schedules={calendar.status === 'success' ? activeDashboardSlots(calendar.data) : []} />
    </div>
    <div className="admin-bottom-grid">
      <UrgentCard items={dashboardUrgentItems([confirmations, changes, reminders], capacity, today)} confirmations={confirmations} changes={changes} reminders={reminders} capacity={capacity} today={today} />
      <ReminderCard request={reminders} today={today} />
      <StudioCapacityCard request={capacity} slot={slot} today={today} onSlotChange={setSlot} />
    </div>
  </>
}
