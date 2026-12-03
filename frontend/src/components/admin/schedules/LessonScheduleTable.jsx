import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { Eye, House, SquarePen } from 'lucide-react'
import Pagination from '@/components/admin/Pagination'
import { Button } from '@/components/ui/button'
import SlotCapacity from './SlotCapacity'

export default function LessonScheduleTable({ pagination, slots, onPageChange, onAction }) {
  const { rows, total, pageCount, currentPage, start, end } = pagination
  const slotById = new Map(slots.map((slot) => [slot.id, slot]))
  return <section className="lesson-table-card" aria-label="Daftar jadwal les">
    <p className="sr-only" role="status">{total} jadwal ditemukan. Menampilkan {start} sampai {end}. Halaman {currentPage} dari {pageCount}.</p>
    <div className="lesson-table-scroll" role="region" aria-label="Tabel jadwal, geser untuk kolom lainnya" tabIndex={0}>
      <ResponsiveTable labels={["Jam","Nama Siswa","Instrumen","Pengajar","Studio/Lokasi","Kapasitas","Aksi"]} className="lesson-table">
        <caption className="sr-only">Daftar jadwal les berdasarkan filter dan pencarian</caption>
        <thead><tr>{['JAM', 'NAMA SISWA', 'INSTRUMEN', 'PENGAJAR', 'STUDIO/LOKASI', 'KAPASITAS', 'AKSI'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((row) => <tr key={row.id}>
          <td className="lesson-time">{row.startTime}–{row.endTime}</td><th scope="row">{row.student}</th><td>{row.instrument}</td><td>{row.teacher}</td>
          <td>{row.locationType === 'visit' ? <span className="lesson-visit"><House size={20} aria-hidden="true" /><span>Visit - {row.visitAddress}</span></span> : row.studio}</td>
          <td className={row.locationType === 'visit' ? 'mobile-visit-capacity' : undefined}><SlotCapacity slot={slotById.get(row.slotId)} /></td>
          <td><div className="lesson-row-actions">{[
            { action: 'edit', label: 'Edit Jadwal', icon: SquarePen }, { action: 'detail', label: 'Lihat Detail', icon: Eye },
          ].map(({ action, label, icon: Icon }) => <Button key={action} className="lesson-icon-button" aria-label={`${label}: ${row.student}, ${row.startTime}`} aria-haspopup="dialog" onClick={(event) => onAction(action, row.id, event.currentTarget)}>
            <Icon size={21} aria-hidden="true" /><span role="tooltip" className="lesson-tooltip">{label}</span>
          </Button>)}</div></td>
        </tr>) : <tr><td colSpan={7} className="lesson-empty">Tidak ada jadwal yang sesuai dengan filter atau pencarian.</td></tr>}</tbody>
      </ResponsiveTable>
    </div>
    <footer className="lesson-table-footer">
      <p>Menampilkan {rows.length} dari {total} jadwal</p>
      <Pagination label="Pagination jadwal les" className="lesson-pagination" page={currentPage} pageCount={pageCount} onChange={onPageChange} compact={false} />
    </footer>
  </section>
}
