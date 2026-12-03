import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { CalendarDays } from 'lucide-react'
import DashboardCard from './DashboardCard'
import { Button } from '@/components/ui/button'
import { instrumentNames } from '@/data/musicCatalog'
import { schedulesOnDate } from '@/utils/dashboard'
import { formatDate, shiftDate } from '@/utils/dates'

export default function ScheduleCard({ schedules, today, selectedDate, onDateChange, instrument, onInstrumentChange }) {
  const rows = schedulesOnDate(schedules, selectedDate).filter((row) => instrument === 'Semua' || row.instrument === instrument).slice(0, 4)
  const instruments = ['Semua', ...instrumentNames]
  return (
    <DashboardCard id="schedule-title" title="Jadwal Les" icon={CalendarDays} to="/admin/jadwal-les" action="Lihat semua" className="schedule-card">
      <div className="schedule-controls">
        <div className="schedule-days" role="group" aria-label="Filter waktu jadwal">
          <Button aria-pressed={selectedDate === today} onClick={() => onDateChange(today)}>Hari Ini ({formatDate(today, { day: 'numeric', month: 'short' })})</Button>
          <Button aria-pressed={selectedDate === shiftDate(today, 1)} onClick={() => onDateChange(shiftDate(today, 1))}>Besok ({formatDate(shiftDate(today, 1), { day: 'numeric', month: 'short' })})</Button>
        </div>
        <div className="instrument-filters" role="group" aria-label="Filter instrumen">
          <span>INSTRUMEN:</span>
          {instruments.map((item) => <Button key={item} aria-pressed={item === instrument} onClick={() => onInstrumentChange(item)}>{item}</Button>)}
        </div>
      </div>
      <p className={selectedDate === today || selectedDate === shiftDate(today, 1) ? "sr-only" : "capacity-slot"} role="status">{rows.length} jadwal pada {formatDate(selectedDate, { dateStyle: 'long' })}, instrumen {instrument}.</p>
      <div className="schedule-table-scroll" role="region" aria-label="Tabel jadwal les, geser untuk kolom lainnya" tabIndex={0}>
        <ResponsiveTable labels={["Jam","Nama Siswa","Pengajar","Studio/Lokasi","Instrumen"]} className="schedule-table">
          <caption className="sr-only">Jadwal les {formatDate(selectedDate, { dateStyle: 'long' })}</caption>
          <thead><tr>{['Jam', 'Nama Siswa', 'Pengajar', 'Studio/Lokasi', 'Instrumen'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{rows.length ? rows.map((row) => (
            <tr key={row.id}><td>{row.startTime}–{row.endTime}</td><th scope="row">{row.student}</th><td>{row.teacher}</td><td>{row.locationType === 'visit' ? `Visit - ${row.visitAddress}` : row.studio}</td><td>{row.instrument}</td></tr>
          )) : <tr><td colSpan={5} className="empty-schedule">Tidak ada jadwal yang sesuai dengan filter.</td></tr>}</tbody>
        </ResponsiveTable>
      </div>
    </DashboardCard>
  )
}
