import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { Eye, SquarePen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Pagination from '@/components/admin/Pagination'
import { formatParentPhone } from '@/utils/students'

export default function StudentTable({ pagination, onPageChange, onAction }) {
  const { rows, total, currentPage, pageCount, start, end } = pagination
  return <section className="student-table-card" aria-label="Daftar siswa">
    <p className="sr-only" role="status">{total} siswa ditemukan. Menampilkan {start} sampai {end}. Halaman {currentPage} dari {pageCount}.</p>
    <div className="student-table-scroll" role="region" aria-label="Tabel siswa, geser untuk kolom lainnya" tabIndex={0}>
      <ResponsiveTable labels={["No.","Nama Siswa","Instrumen","No. HP Orang Tua","Aksi"]} className="student-table"><caption className="sr-only">Data siswa dan nomor telepon orang tua</caption>
        <thead><tr>{['No', 'NAMA SISWA', 'INSTRUMEN', 'No. HP (Orang tua)', 'AKSI'].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((student, index) => <tr key={student.id}>
          <td>{start + index}.</td><th scope="row">{student.name}</th><td>{student.instrument}</td><td>{formatParentPhone(student.parentPhone)}</td>
          <td><div className="student-row-actions">{[{ type: 'detail', label: 'Detail Siswa', icon: Eye }, { type: 'edit', label: 'Edit Siswa', icon: SquarePen }].map(({ type, label, icon: Icon }) => <Button key={type} className="student-icon-button" aria-label={`${label}: ${student.name}`} aria-haspopup="dialog" onClick={(event) => onAction(type, student.id, event.currentTarget)}>
            <Icon size={21} aria-hidden="true" /><span className="student-tooltip" role="tooltip">{label}</span>
          </Button>)}</div></td>
        </tr>) : <tr><td colSpan={5} className="student-empty">Tidak ada siswa yang sesuai dengan pencarian.</td></tr>}</tbody>
      </ResponsiveTable>
    </div>
    <footer className="student-table-footer"><p>Menampilkan {rows.length} dari {total} Siswa</p>
      <Pagination page={currentPage} pageCount={pageCount} onChange={onPageChange} label="Pagination data siswa" />
    </footer>
  </section>
}
