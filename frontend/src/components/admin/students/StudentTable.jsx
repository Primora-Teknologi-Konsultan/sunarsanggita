import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { Eye, SquarePen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Pagination from '@/components/admin/Pagination'
import { studentStatusLabel } from '@/services/students'

export default function StudentTable({ pagination, onPageChange, onAction, emptyMessage }) {
  const { rows, total, currentPage, pageCount, start, end } = pagination
  return <section className="student-table-card" aria-label="Daftar siswa">
    <p className="sr-only" role="status">{total} siswa ditemukan. Menampilkan {start} sampai {end}. Halaman {currentPage} dari {pageCount}.</p>
    <div className="student-table-scroll" role="region" aria-label="Tabel siswa, geser untuk kolom lainnya" tabIndex={0}>
      <ResponsiveTable labels={["No.","Nama Siswa","Instrumen Utama","Kontak Siswa/Wali","Aksi"]} className="student-table"><caption className="sr-only">Data siswa, instrumen utama, kontak dan status</caption>
        <thead><tr>{['No', 'NAMA SISWA', 'INSTRUMEN UTAMA', 'KONTAK SISWA/WALI', 'AKSI'].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((student, index) => <tr key={student.id}>
          <td>{start + index}.</td><th scope="row">{student.name}<span className="student-api-secondary">Status: {studentStatusLabel(student.status)}</span></th>
          <td>{student.instrument}{student.instruments.length > 1 && <span className="student-api-secondary">+{student.instruments.length - 1} instrumen lainnya</span>}</td>
          <td>{student.guardian ? <><span>Wali: {student.guardian.name}</span><span className="student-api-secondary">{student.guardian.whatsapp}</span>{student.whatsapp && <span className="student-api-secondary">Siswa: {student.whatsapp}</span>}</> : <><span>Kontak siswa</span><span className="student-api-secondary">{student.whatsapp || 'Tidak tersedia'}</span></>}</td>
          <td><div className="student-row-actions">{[{ type: 'detail', label: 'Detail Siswa', icon: Eye }, { type: 'edit', label: 'Edit Siswa', icon: SquarePen }].map(({ type, label, icon: Icon }) => <Button key={type} className="student-icon-button" aria-label={`${label}: ${student.name}`} aria-haspopup="dialog" onClick={(event) => onAction(type, student.id, event.currentTarget)}>
            <Icon size={21} aria-hidden="true" /><span className="student-tooltip" role="tooltip">{label}</span>
          </Button>)}</div></td>
        </tr>) : <tr><td colSpan={5} className="student-empty">{emptyMessage || 'Tidak ada siswa yang sesuai dengan pencarian.'}</td></tr>}</tbody>
      </ResponsiveTable>
    </div>
    <footer className="student-table-footer"><p>Menampilkan {rows.length} dari {total} Siswa</p>
      <Pagination page={currentPage} pageCount={pageCount} onChange={onPageChange} label="Pagination data siswa" />
    </footer>
  </section>
}
