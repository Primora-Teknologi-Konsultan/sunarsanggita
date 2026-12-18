import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { Eye, House, SquarePen } from 'lucide-react'
import Pagination from '@/components/admin/Pagination'
import { Button } from '@/components/ui/button'
import { confirmationLabels, scheduleStatusLabels } from '@/services/schedules'
import { formatScheduleDate } from '@/utils/scheduleDates'
import { scheduleFormMessage } from '@/utils/creationCapacity'
import ApiScheduleCapacity from './ApiScheduleCapacity'

export default function LessonScheduleTable({ pagination, reader, capacityRevisions, onPageChange, onAction, onRetry, emptyMessage }) {
  const { rows, total, pageCount, currentPage, start, end } = pagination
  return <section className="lesson-table-card" aria-label="Daftar jadwal les">
    <p className="sr-only" role="status">{total} baris ditemukan. Menampilkan {start} sampai {end}. Halaman {currentPage} dari {pageCount}.</p>
    <div className="lesson-table-scroll" role="region" aria-label="Tabel jadwal, geser untuk kolom lainnya" tabIndex={0}>
      <ResponsiveTable labels={["Tanggal/Jam","Nama Siswa","Instrumen","Pengajar","Studio/Lokasi","Kapasitas","Aksi"]} className="lesson-table">
        <caption className="sr-only">Daftar siswa dan jadwal les</caption>
        <thead><tr>{['TANGGAL/JAM', 'NAMA SISWA', 'INSTRUMEN', 'PENGAJAR', 'STUDIO/LOKASI', 'KAPASITAS', 'AKSI'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((row) => <tr key={`${row.rowType}:${row.id}`}>
          <td className="lesson-time">{formatScheduleDate(row.date)}<span className="schedule-api-secondary">{row.startTime}–{row.endDate !== row.date ? `${formatScheduleDate(row.endDate)} ` : ''}{row.endTime} WITA</span></td>
          <th scope="row">{row.rowType === 'empty' ? 'Belum ada peserta aktif' : row.rowType === 'unavailable' ? 'Nama siswa belum tersedia' : row.student}<span className="schedule-api-secondary">Jadwal: {scheduleStatusLabels[row.status]}</span>
            {row.enrollmentId && <span className="schedule-api-secondary">Konfirmasi: {confirmationLabels[row.confirmationStatus]}</span>}
            {row.detailState === 'error' && <><span className="schedule-api-error">{scheduleFormMessage(row.detailError)}</span><Button className="schedule-api-retry" onClick={onRetry}>Coba Lagi</Button></>}
            {row.detailState === 'limited' && <span className="schedule-api-secondary">Buka Detail untuk melihat siswa.</span>}
          </th><td>{row.instrument}{row.seriesId && <span className="schedule-api-secondary">Berulang</span>}</td><td>{row.teacher}</td>
          <td>{row.locationType === 'visit' ? <span className="lesson-visit"><House size={20} aria-hidden="true" /><span>Visit — {row.visitAddress}</span></span> : row.studio}</td>
          <td><ApiScheduleCapacity key={`${row.studioId}:${row.startsAt}:${row.classUsed}:${capacityRevisions?.[row.scheduleId] || 0}`} slot={row} reader={reader} /></td>
          <td><div className="lesson-row-actions">{[{ action: 'edit', label: 'Edit Jadwal', icon: SquarePen }, { action: 'detail', label: 'Lihat Detail', icon: Eye }].map(({ action, label, icon: Icon }) => <Button key={action} className="lesson-icon-button" disabled={action === 'edit' && row.status === 'DIBATALKAN'} aria-label={`${label}: ${scheduleFormMessage(row.student)}, ${row.startTime} WITA`} aria-haspopup="dialog" onClick={(event) => onAction(action, row, event.currentTarget)}>
            <Icon size={21} aria-hidden="true" /><span role="tooltip" className="lesson-tooltip">{label}</span>
          </Button>)}</div></td>
        </tr>) : <tr><td colSpan={7} className="lesson-empty">{emptyMessage || 'Tidak ada jadwal yang sesuai.'}</td></tr>}</tbody>
      </ResponsiveTable>
    </div>
    <footer className="lesson-table-footer"><p>Menampilkan {start}–{end} dari {total} data</p><Pagination label="Pagination jadwal les" className="lesson-pagination" page={currentPage} pageCount={pageCount} onChange={onPageChange} /></footer>
  </section>
}
