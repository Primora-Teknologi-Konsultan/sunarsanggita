import { useEffect, useState } from 'react'
import { CalendarCheck, CalendarClock, Users } from 'lucide-react'
import { dashboardStatistics, dashboardSlots, dashboardUrgent, recentReminders, studioCapacity } from '@/utils/dashboard'
import { operationalDate } from '@/utils/reminders'
import AdminHeader from '@/components/admin/AdminHeader'
import StatCard from '@/components/admin/StatCard'
import ScheduleCard from '@/components/admin/ScheduleCard'
import ScheduleCalendar from '@/components/admin/ScheduleCalendar'
import { ReminderCard, StudioCapacityCard, UrgentCard } from '@/components/admin/DashboardSummaryCards'
import { useAdminData } from '@/hooks/useAdminData'

const statIcons = { today: CalendarCheck, upcoming: CalendarClock, students: Users }

export default function AdminDashboard() {
  const today = operationalDate()
  const { data, studios, confirmations, reminders } = useAdminData()
  const [chosenSlot, setChosenSlot] = useState('')
  const slots = dashboardSlots(data, today)
  const slot = slots.includes(chosenSlot) ? chosenSlot : slots[0] || ''
  const statistics = dashboardStatistics(data.schedules, today)
  const [selectedDate, setSelectedDate] = useState(today)
  const [instrument, setInstrument] = useState('Semua')
  useEffect(() => { document.title = 'Dashboard Admin | Sunar Sanggita Music' }, [])
  return (
    <>
      <AdminHeader today={today} welcome="Selamat Datang" title="Admin Sunar Sanggita" subtitle="Kelola jadwal les, pantau kapasitas studio, dan pengiriman pengingat otomatis." />
      <div className="admin-stat-grid">{statistics.map((stat) => <StatCard key={stat.id} {...stat} icon={statIcons[stat.id]} />)}</div>
      {data.schedules.some((row) => !row.date) && <p className="capacity-slot">Jadwal berulang mendatang dihitung untuk tujuh hari berikutnya.</p>}
      <div className="admin-middle-grid">
        <ScheduleCard schedules={data.schedules} today={today} selectedDate={selectedDate} onDateChange={setSelectedDate} instrument={instrument} onInstrumentChange={setInstrument} />
        <ScheduleCalendar today={today} selectedDate={selectedDate} onSelect={setSelectedDate} schedules={data.schedules} />
      </div>
      <div className="admin-bottom-grid">
        <UrgentCard items={dashboardUrgent(data, studios, confirmations, reminders, today)} /><ReminderCard items={recentReminders(reminders)} />
        <StudioCapacityCard studios={studioCapacity(data, studios, today, slot)} slot={slot} slots={slots} today={today} onSlotChange={setChosenSlot} />
      </div>
    </>
  )
}
