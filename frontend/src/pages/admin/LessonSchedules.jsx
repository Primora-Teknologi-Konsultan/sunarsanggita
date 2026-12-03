import { useSearchParams } from 'react-router-dom'
import { operationalDate } from '@/utils/reminders'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CalendarArrowUp, CalendarCheck, CalendarClock, Users } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import StatCard from '@/components/admin/StatCard'
import ScheduleFilters from '@/components/admin/schedules/ScheduleFilters'
import LessonScheduleTable from '@/components/admin/schedules/LessonScheduleTable'
import AddScheduleDialog from '@/components/admin/schedules/AddScheduleDialog'
import DetailScheduleDialog from '@/components/admin/schedules/DetailScheduleDialog'
import EditScheduleDialog from '@/components/admin/schedules/EditScheduleDialog'
import { editLessonSchedule } from '@/utils/editLessonSchedule'
import { createScheduleFormOptions } from '@/data/scheduleForm'
import { addLessonSchedule, updatedScheduleStatistics } from '@/utils/addLessonSchedule'
import { scheduleStatistics } from '@/data/lessonSchedules'
import { parseDate } from '@/utils/dates'
import { useAdminData } from '@/hooks/useAdminData'
import { filterLessonSchedules, paginateSchedules } from '@/utils/lessonSchedules'
import './lessonSchedules.css'

const icons = { total: CalendarCheck, today: CalendarClock, upcoming: CalendarArrowUp, visit: Users }

export default function LessonSchedules() {
  const { today, data, commitScheduleChange, students, teachers, studios } = useAdminData()
  const [routeFilters, setRouteFilters] = useSearchParams()
  const formOptions = createScheduleFormOptions(data.schedules, students, teachers, studios)
  const [addOpen, setAddOpen] = useState(false)
  const [savedScheduleId, setSavedScheduleId] = useState(null)
  const addButtonRef = useRef(null)
  const detailTriggerRef = useRef(null)
  const queuedEditRef = useRef(null)
  const [updateNotice, setUpdateNotice] = useState(null)
  const [filters, setFilters] = useState(() => ({ day: parseDate(today).getUTCDay(), studio: routeFilters.get('studio') || '', instrument: '', teacher: '', search: '' }))
  const [page, setPage] = useState(1)
  const [pendingAction, setPendingAction] = useState(null)
  useEffect(() => { document.title = 'Manajemen Jadwal Les | Sunar Sanggita Music' }, [])
  // Efek berjalan setelah state tabel/statistik dan penutupan modal dikomit React.
  // Saat memakai API, set ID ini hanya setelah response sukses dari backend.
  useEffect(() => {
    if (savedScheduleId) toast.success('Jadwal berhasil ditambahkan!', {
      id: `schedule-saved-${savedScheduleId}`,
      description: 'Jadwal les baru telah berhasil disimpan.',
    })
  }, [savedScheduleId])
  useEffect(() => {
    if (updateNotice) toast.success('Jadwal berhasil diperbarui!', { description: 'Perubahan jadwal les berhasil disimpan.' })
  }, [updateNotice])
  const routeDate = routeFilters.get('date')
  const upcoming = routeFilters.get('period') === 'upcoming'
  const source = routeDate ? data.schedules.filter((row) => row.date === routeDate) : upcoming ? data.schedules.filter((row) => row.date > operationalDate()) : data.schedules
  const filtered = routeDate || upcoming ? source.filter((row) => filterLessonSchedules([row], { ...filters, day: row.day }).length).sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)) : filterLessonSchedules(source, filters)
  const pagination = paginateSchedules(filtered, page)
  const statistics = updatedScheduleStatistics(scheduleStatistics, data.schedules, today)

  function saveSchedule(form) {
    let result
    try {
      result = addLessonSchedule(data, form, formOptions, today, `local-${crypto.randomUUID()}`)
      if (!result.errors && !result.error) commitScheduleChange(result, 'Jadwal Baru')
    } catch {
      const error = 'Jadwal gagal disimpan. Silakan coba lagi.'
      toast.error('Gagal menyimpan jadwal', { description: error, id: 'schedule-save-error' })
      return { error }
    }
    if (result.errors) {
      if (result.reason === 'capacity') toast.warning('Kapasitas studio penuh', {
        description: 'Pilih studio atau jam lain untuk melanjutkan.', id: 'schedule-capacity-warning',
      })
      if (result.reason === 'conflict') toast.warning('Jadwal pengajar bentrok', { description: 'Pengajar memiliki jadwal lain pada waktu tersebut.' })
      return result
    }
    setRouteFilters({})
    setFilters({ day: result.schedule.day, studio: '', instrument: '', teacher: '', search: result.schedule.student })
    setPage(1)
    setPendingAction(null)
    setAddOpen(false)
    setSavedScheduleId(result.schedule.id)
    toast.dismiss('schedule-capacity-warning')
    toast.dismiss('schedule-save-error')
    return result
  }

  function updateFilter(key, value) {
    if (key === 'day') setRouteFilters({})
    setFilters((previous) => ({ ...previous, [key]: value }))
    setPage(1)
  }

  function updateSchedule(id, form) {
    let result
    try {
      result = editLessonSchedule(data, id, form, formOptions, today)
      if (!result.errors && !result.error) commitScheduleChange(result, 'Perubahan Jadwal', data.schedules.find((row) => row.id === id))
    }
    catch {
      const error = 'Perubahan gagal disimpan. Silakan coba lagi.'
      toast.error('Gagal memperbarui jadwal', { description: error })
      return { error }
    }
    if (result.errors || result.error) {
      if (result.reason === 'capacity') toast.warning('Kapasitas studio penuh', { description: 'Silakan pilih studio atau slot waktu lainnya.' })
      if (result.reason === 'conflict') toast.warning('Jadwal pengajar bentrok', { description: 'Pengajar memiliki jadwal lain pada waktu tersebut.' })
      if (result.error) toast.error('Gagal memperbarui jadwal', { description: result.error })
      return result
    }
    setRouteFilters({})
    setFilters({ day: result.schedule.day, studio: '', instrument: '', teacher: '', search: result.schedule.student })
    setPage(1)
    setPendingAction(null)
    setUpdateNotice({ id })
    return result
  }

  function handleAction(type, scheduleId = null, trigger = null) {
    if (trigger) detailTriggerRef.current = trigger
    // Titik integrasi form/modal berikutnya; ID disimpan, belum mengubah data.
    setPendingAction({ type, scheduleId })
  }

  const selected = data.schedules.find((row) => row.id === pendingAction?.scheduleId)
  return <div className="lesson-management">
    <AdminHeader today={today} breadcrumb="Jadwal Les" title="Manajemen Jadwal Les" subtitle="Kelola jadwal sesi les, pengajar, murid, dan kapasitas studio" />
    <div className="admin-stat-grid lesson-stat-grid">{statistics.map((stat) => <StatCard key={stat.id} {...stat} icon={icons[stat.id]} />)}</div>
    <ScheduleFilters filters={filters} studioNames={studios.map((studio) => studio.name)} teachers={teachers.map((teacher) => ({ value: teacher.id, label: teacher.name }))} onChange={updateFilter} addButtonRef={addButtonRef} onAdd={() => { setPendingAction(null); setAddOpen(true) }} />
    <LessonScheduleTable pagination={pagination} slots={data.capacitySlots} onPageChange={setPage} onAction={handleAction} />
    {addOpen && <AddScheduleDialog open={addOpen} onOpenChange={setAddOpen} returnFocusRef={addButtonRef} options={formOptions} onSave={saveSchedule} />}
    {pendingAction?.type === 'detail' && selected && <DetailScheduleDialog
      schedule={selected} slot={data.capacitySlots.find((slot) => slot.id === selected.slotId)} returnFocusRef={detailTriggerRef}
      onOpenChange={(open) => { if (!open) setPendingAction(null) }}
      onEdit={(id) => { queuedEditRef.current = id; setPendingAction(null) }}
      onAfterClose={() => {
        const id = queuedEditRef.current
        queuedEditRef.current = null
        if (id) handleAction('edit', id)
      }} />}
    {pendingAction?.type === 'edit' && selected && <EditScheduleDialog key={selected.id} schedule={selected} options={formOptions}
      returnFocusRef={detailTriggerRef} fallbackFocusRef={addButtonRef} onSave={updateSchedule}
      onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
  </div>
}
