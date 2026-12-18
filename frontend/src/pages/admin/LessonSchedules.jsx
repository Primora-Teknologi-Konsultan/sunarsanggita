import DatePicker from '@/components/ui/date-picker'
import { useSearchParams } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CalendarArrowUp, CalendarCheck, CalendarClock, ChevronLeft, ChevronRight, Users } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import StatCard from '@/components/admin/StatCard'
import ScheduleFilters from '@/components/admin/schedules/ScheduleFilters'
import LessonScheduleTable from '@/components/admin/schedules/LessonScheduleTable'
import DetailScheduleDialog from '@/components/admin/schedules/DetailScheduleDialog'
import EditScheduleDialog from '@/components/admin/schedules/EditScheduleDialog'
import AddScheduleDialog from '@/components/admin/schedules/AddScheduleDialog'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { SkeletonTable } from '@/components/common/DataLoadingBoundary'
import { Button } from '@/components/ui/button'
import { useApiResource } from '@/hooks/useApiResource'
import { getInstruments } from '@/services/catalogs'
import { getStudios } from '@/services/studios'
import { getTeachers } from '@/services/teachers'
import { isApiUuid } from '@/services/guardians'
import { createScheduleReader } from '@/services/scheduleReader'
import { apiScheduleStatistics, filterApiScheduleRows, scheduleApiError } from '@/services/schedules'
import { scheduleDate, scheduleRange, scheduleWeekday, shiftScheduleDate, validScheduleDate, formatScheduleDate, scheduleDateForWeekday, affectedStudioScheduleIds } from '@/utils/scheduleDates'
import { paginateItems } from '@/utils/pagination'
import { formatSchedulePeriod } from '@/utils/schedulePresentation'
import { scheduleFormMessage } from '@/utils/creationCapacity'
import './lessonSchedules.css'
import './scheduleApi.css'
import './scheduleCreation.css'

const statisticsConfig = [{ id: 'total', label: 'Total Jadwal', icon: CalendarCheck, tone: 'indigo' }, { id: 'today', label: 'Jadwal Hari Ini', icon: CalendarClock, tone: 'green' }, { id: 'upcoming', label: 'Jadwal Mendatang', icon: CalendarArrowUp, tone: 'orange' }, { id: 'visit', label: 'Jadwal Visit', icon: Users, tone: 'blue' }]
function catalogOptions(records, slots, idKey, nameKey) {
  const options = new Map((records || []).map((row) => [row.id, row.name]))
  for (const slot of slots) if (slot[idKey] && !options.has(slot[idKey])) options.set(slot[idKey], slot[nameKey])
  return [...options].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'id-ID'))
}

export default function LessonSchedules() {
  const [routeFilters, setRouteFilters] = useSearchParams()
  const today = scheduleDate()
  const dateParameter = routeFilters.get('date'), studioParameter = routeFilters.get('studio')
  const routeDate = validScheduleDate(dateParameter) ? dateParameter : null
  const upcoming = !routeDate && routeFilters.get('period') === 'upcoming'
  const [anchor, setAnchor] = useState(() => routeDate || today)
  const [reader] = useState(createScheduleReader)
  const [filters, setFilters] = useState(() => ({ day: upcoming ? null : scheduleWeekday(routeDate || today), studio: isApiUuid(studioParameter) ? studioParameter : studioParameter === 'Visit' ? 'Visit' : '', instrument: '', teacher: '', search: '' }))
  const [page, setPage] = useState(1), [pendingAction, setPendingAction] = useState(null)
  const [capacityRevisions, setCapacityRevisions] = useState({})
  const [savedSchedule, setSavedSchedule] = useState(null)
  const addButtonRef = useRef(null), detailTriggerRef = useRef(null), queuedEditRef = useRef(null)
  useEffect(() => { document.title = 'Manajemen Jadwal Les | Sunar Sanggita Music'; return () => reader.clear() }, [reader])
  const rangeAnchor = routeDate || (upcoming ? today : anchor)
  const rangeMode = routeDate ? 'day' : upcoming ? 'upcoming' : 'week'
  const range = useMemo(() => scheduleRange(rangeAnchor, rangeMode), [rangeAnchor, rangeMode])
  const serverStudio = isApiUuid(filters.studio) ? filters.studio : ''
  const fetcher = useCallback((options) => reader.load({ from: range.from, to: range.to, teacherId: filters.teacher, studioId: serverStudio }, options), [reader, range, filters.teacher, serverStudio])
  const list = useApiResource(fetcher, scheduleApiError)
  const teachers = useApiResource(getTeachers, scheduleApiError), studios = useApiResource(getStudios, scheduleApiError), instruments = useApiResource(getInstruments, scheduleApiError)
  const slots = list.data?.slots || []
  const visibleFilters = { ...filters, day: routeDate ? scheduleWeekday(routeDate) : upcoming ? null : filters.day }
  const selectedDate = routeDate || (upcoming ? today : filters.day == null ? anchor : scheduleDateForWeekday(anchor, filters.day))
  const rows = filterApiScheduleRows(list.data?.rows || [], visibleFilters)
  const pagination = paginateItems(rows, page, 6)
  const statistics = apiScheduleStatistics(slots, today)
  function changeFilter(key, value) {
    if (key === 'day') {
      setAnchor(scheduleDateForWeekday(rangeAnchor, value))
      if (routeDate || upcoming) setRouteFilters(previous => { const next = new URLSearchParams(previous); next.delete('date'); next.delete('period'); return next })
    }
    setFilters((previous) => ({ ...previous, [key]: value })); setPage(1)
  }
  function changePeriod(date) {
    if (!validScheduleDate(date)) return
    setAnchor(date); setRouteFilters({}); setFilters((previous) => ({ ...previous, day: scheduleWeekday(date) })); setPage(1)
  }
  function action(type, row, trigger) {
    if (trigger) detailTriggerRef.current = trigger
    setPendingAction({ type, scheduleId: row?.scheduleId, enrollmentId: row?.enrollmentId })
  }
  function refreshAfterEnrollment(changedSlots) {
    const affected = affectedStudioScheduleIds(list.data?.rows || [], changedSlots)
    if (affected.size) {
      setCapacityRevisions(previous => {
        const next = { ...previous }
        for (const id of affected) next[id] = (previous[id] || 0) + 1
        return next
      })
    }
    return list.load({ keepData: true })
  }
  const refresh = () => { reader.clear(); void list.load() }
  function showSavedSchedule(record) {
    reader.clear()
    setPendingAction(null); setAnchor(record.date); setRouteFilters({ date: record.date })
    setFilters({ day: scheduleWeekday(record.date), studio: '', instrument: '', teacher: '', search: '' }); setPage(1)
    void list.load({ keepData: true })
  }
  async function editedSchedule(record) {
    reader.clear()
    const results = await Promise.allSettled([reader.detail(record.scheduleId, { fresh: true }), reader.history(record.scheduleId, { fresh: true })])
    const refreshError = results.some(result => result.status === 'rejected') ? 'Sebagian informasi terbaru belum berhasil dimuat. Muat ulang daftar atau Detail; jangan menyimpan perubahan ulang.' : ''
    setPendingAction(null); setSavedSchedule({ ...record, refreshError })
    if (record.observed) {
      toast.info('Data jadwal sudah diperiksa.', { description: 'Periksa Detail dan riwayat sebelum membuat perubahan lain.' })
      showSavedSchedule(record)
    } else toast.success('Perubahan jadwal berhasil disimpan.', { description: 'Berlaku untuk seluruh siswa pada pertemuan ini.' })
    if (refreshError) toast.warning(record.observed ? 'Sebagian data terbaru belum berhasil dimuat.' : 'Jadwal tersimpan, sebagian data belum dimuat.', { description: refreshError })
    await list.load({ keepData: true })
  }
  async function createdSchedule(record) {
    // Never use the create response's stale _count; read the committed detail.
    reader.clear()
    let refreshError = ''
    try { await reader.detail(record.scheduleId) } catch (error) { refreshError = scheduleApiError(error).error }
    setPendingAction(null); setSavedSchedule({ ...record, refreshError })
    toast.success(record.generatedSessions ? `Jadwal berulang berhasil dibuat untuk ${record.generatedSessions} pertemuan.` : 'Jadwal berhasil ditambahkan!', { description: 'Jadwal dan siswa berhasil disimpan. Pengiriman pesan belum dipastikan.' })
    if (refreshError) toast.warning('Jadwal tersimpan, detail belum berhasil dimuat.', { description: 'Muat ulang daftar atau buka tanggal jadwal. Jangan membuat ulang sesi yang sama.' })
    await list.load({ keepData: true })
  }
  return <div className="lesson-management">
    <AdminHeader today={today} breadcrumb="Jadwal Les" title="Manajemen Jadwal Les" subtitle="Kelola jadwal sesi les, pengajar, murid, dan kapasitas studio" />
    <div className="admin-stat-grid lesson-stat-grid">{statisticsConfig.map(({ id, ...stat }) => <StatCard key={id} {...stat} value={list.data ? statistics[id] : '—'} />)}</div>
    {slots.some(slot => slot.status === 'DIBATALKAN') && <p className="schedule-field-help">Sesi dibatalkan tidak dihitung pada ringkasan.</p>}
    <p className="schedule-api-scope">{formatSchedulePeriod(range.first, range.last)} (WITA)</p>
    <div className="schedule-period-controls"><label htmlFor="schedule-period-date">Pilih Tanggal</label><Button aria-label="Minggu sebelumnya" onClick={() => changePeriod(shiftScheduleDate(selectedDate, -7))}><ChevronLeft size={18} aria-hidden="true" /></Button>
      <DatePicker id="schedule-period-date" value={selectedDate} onChange={(event) => changePeriod(event.target.value)} />
      <Button aria-label="Minggu berikutnya" onClick={() => changePeriod(shiftScheduleDate(selectedDate, 7))}><ChevronRight size={18} aria-hidden="true" /></Button><Button onClick={refresh}>Muat Ulang</Button>
    </div>
    {(dateParameter && !routeDate || studioParameter && !isApiUuid(studioParameter) && studioParameter !== 'Visit') && <p className="schedule-api-notice" role="status">Sebagian pilihan pada tautan tidak tersedia. Silakan pilih tanggal atau Studio kembali.</p>}
    <ScheduleFilters filters={visibleFilters} teachers={catalogOptions(teachers.data, slots, 'teacherId', 'teacher')} studios={catalogOptions(studios.data, slots, 'studioId', 'studio')} instruments={catalogOptions(instruments.data, slots, 'instrumentId', 'instrument')}
      onChange={changeFilter} addButtonRef={addButtonRef} onAdd={() => setPendingAction({ type: 'add' })} />

    {savedSchedule && <div className="schedule-saved-notice" role="status"><p>{savedSchedule.observed ? 'Data jadwal sudah diperiksa pada' : 'Jadwal tersimpan pada'} {formatScheduleDate(savedSchedule.date)} (WITA). {savedSchedule.observed ? 'Buka Detail untuk memeriksa riwayatnya.' : 'Buka tanggal tersebut untuk melihatnya.'}</p>
      {savedSchedule.refreshError && <p className="schedule-api-error">{scheduleFormMessage(savedSchedule.refreshError)}</p>}<Button className="schedule-cancel" onClick={() => showSavedSchedule(savedSchedule)}>Lihat Jadwal {formatScheduleDate(savedSchedule.date)}</Button></div>}
    {[['pengajar', teachers], ['studio', studios], ['instrumen', instruments]].map(([label, request]) => request.status === 'error' && <StudioRequestState key={label} request={{ ...request, error: scheduleFormMessage(request.error) }} label={`pilihan ${label}`} />)}
    <div aria-busy={list.status === 'loading'}>
      <StudioRequestState request={{ ...list, error: scheduleFormMessage(list.error) }} label="daftar jadwal" />
      {!list.data && list.status === 'loading' && <SkeletonTable columns={7} rows={6} />}
      {list.data && <>
        {!!list.data.failed && <p className="schedule-api-error" role="status">Data siswa pada {list.data.failed} jadwal belum berhasil dimuat. Coba muat ulang.</p>}
        {!!list.data.limited && <p className="schedule-api-notice" role="status">Nama siswa pada {list.data.limited} jadwal belum ditampilkan. Buka Detail atau pilih rentang tanggal yang lebih pendek.</p>}
        <LessonScheduleTable pagination={pagination} reader={reader} capacityRevisions={capacityRevisions} onPageChange={setPage} onAction={action} onRetry={() => list.load({ keepData: true })} emptyMessage={!slots.length ? filters.search || filters.instrument || filters.teacher || filters.studio ? 'Tidak ada jadwal yang sesuai.' : 'Belum ada jadwal pada periode ini.' : undefined} />
      </>}
    </div>
    {pendingAction?.type === 'detail' && <DetailScheduleDialog key={`${pendingAction.scheduleId}:${pendingAction.enrollmentId}`} {...pendingAction} reader={reader} returnFocusRef={detailTriggerRef}
      onEnrollmentChange={refreshAfterEnrollment} onOpenChange={(open) => { if (!open) setPendingAction(null) }} onEdit={() => { queuedEditRef.current = { ...pendingAction, type: 'edit' }; setPendingAction(null) }}
      onAfterClose={() => { const queued = queuedEditRef.current; queuedEditRef.current = null; if (queued) setPendingAction(queued) }} />}
    {pendingAction?.type === 'add' && <AddScheduleDialog reader={reader} teachers={teachers} studios={studios} instruments={instruments} onCreated={createdSchedule} onFound={(record) => { showSavedSchedule(record); toast.info('Jadwal ditemukan. Tidak ada jadwal baru yang dibuat.') }} returnFocusRef={addButtonRef} onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
    {pendingAction?.type === 'edit' && <EditScheduleDialog scheduleId={pendingAction.scheduleId} reader={reader} teachers={teachers} studios={studios} instruments={instruments} onSaved={editedSchedule} returnFocusRef={detailTriggerRef} fallbackFocusRef={addButtonRef} onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
  </div>
}
