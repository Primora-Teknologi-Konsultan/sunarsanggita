import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { CalendarDays } from 'lucide-react'
import DashboardCard from './DashboardCard'
import DashboardRequestState from './DashboardRequestState'
import { SkeletonTable } from '@/components/common/DataLoadingBoundary'
import { Button } from '@/components/ui/button'
import { dashboardDate } from '@/utils/dashboardApi'
import { shiftScheduleDate } from '@/utils/scheduleDates'

export default function ScheduleCard({ schedules, request, instruments, today, selectedDate, onDateChange, instrument, onInstrumentChange }) {
  const filtered = schedules.filter(row => !instrument || row.instrumentId === instrument)
  const rows = filtered.slice(0, 4)
  const options = new Map((instruments.data || []).filter(row => row.isActive).map(row => [row.id, row.name]))
  for (const row of schedules) options.set(row.instrumentId, row.instrument)
  return <DashboardCard id="schedule-title" title="Jadwal Les" icon={CalendarDays} to={`/admin/jadwal-les?date=${selectedDate}`} action="Lihat semua" className="schedule-card">
    <div className="schedule-controls">
      <div className="schedule-days" role="group" aria-label="Filter waktu jadwal">
        <Button aria-pressed={selectedDate === today} onClick={() => onDateChange(today)}>Hari Ini ({dashboardDate(today, { day: 'numeric', month: 'short' })})</Button>
        <Button aria-pressed={selectedDate === shiftScheduleDate(today, 1)} onClick={() => onDateChange(shiftScheduleDate(today, 1))}>Besok ({dashboardDate(shiftScheduleDate(today, 1), { day: 'numeric', month: 'short' })})</Button>
      </div>
      <div className="instrument-filters" role="group" aria-label="Filter instrumen"><span>INSTRUMEN:</span>
        <Button aria-pressed={!instrument} onClick={() => onInstrumentChange('')}>Semua</Button>
        {[...options].map(([value, label]) => <Button key={value} aria-pressed={instrument === value} onClick={() => onInstrumentChange(value)}>{label}</Button>)}
      </div>
    </div>
    <DashboardRequestState request={instruments} label="pilihan instrumen" />
    <p className={selectedDate === today || selectedDate === shiftScheduleDate(today, 1) ? 'sr-only' : 'dashboard-meta'} role="status">{dashboardDate(selectedDate, { dateStyle: 'long' })} (WITA)</p>
    <div aria-busy={request.status === 'loading'}>
      <DashboardRequestState request={request} label="jadwal les"><SkeletonTable columns={5} rows={4} /></DashboardRequestState>
      {request.status === 'success' && <>
        {!request.data.complete && <div className="dashboard-request-state" role="status"><p>Sebagian jadwal belum dimuat. Daftar ini belum lengkap.</p><Button className="dashboard-retry" onClick={request.retry}>Muat Ulang</Button></div>}
        <div className="schedule-table-scroll" role="region" aria-label="Tabel jadwal les, geser untuk kolom lainnya" tabIndex={0}>
          <ResponsiveTable labels={['Jam','Nama Siswa','Pengajar','Studio/Lokasi','Instrumen']} className="schedule-table">
            <caption className="sr-only">Jadwal les {dashboardDate(selectedDate, { dateStyle: 'long' })} WITA</caption>
            <thead><tr>{['Jam','Nama Siswa','Pengajar','Studio/Lokasi','Instrumen'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{rows.length ? rows.map(row => <tr key={row.id}><td>{row.startTime}–{row.endTime} WITA</td><th scope="row">{row.rowType === 'empty' ? 'Belum ada siswa terdaftar' : row.student}</th><td>{row.teacher}</td><td>{row.locationType === 'visit' ? `Visit - ${row.visitAddress}` : row.studio}</td><td>{row.instrument}</td></tr>) : <tr><td colSpan={5} className="empty-schedule">{!request.data.complete ? 'Jadwal belum dapat ditampilkan lengkap.' : instrument ? 'Tidak ada jadwal yang sesuai.' : selectedDate === today ? 'Belum ada jadwal hari ini' : selectedDate === shiftScheduleDate(today, 1) ? 'Belum ada jadwal besok' : 'Belum ada jadwal pada tanggal ini.'}</td></tr>}</tbody>
          </ResponsiveTable>
        </div>
      </>}
    </div>
  </DashboardCard>
}
