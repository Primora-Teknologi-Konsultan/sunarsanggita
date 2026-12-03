import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { Eye, SquarePen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Pagination from '@/components/admin/Pagination'
import { formatParentPhone } from '@/utils/students'
import { teacherReferenceText } from '@/utils/teachers'

export default function TeacherTable({ pagination, onPageChange, onAction }) {
  const { rows, total, start, end, currentPage, pageCount } = pagination
  return <>
    <p role="status" className="sr-only">{total} pengajar ditemukan. Menampilkan {start} sampai {end}. Halaman {currentPage} dari {pageCount}.</p>
    <div className="teacher-table-scroll" role="region" aria-label="Tabel pengajar, geser untuk kolom lainnya" tabIndex={0}>
      <ResponsiveTable labels={["No.","ID Pengajar","Nama Pengajar","Instrumen","Studio/Lokasi","No. HP Pengajar","Aksi"]} className="teacher-table"><caption className="sr-only">Data pengajar, identitas publik, instrumen, studio dan kontak</caption>
        <thead><tr>{['No.', 'ID PENGAJAR', 'NAMA PENGAJAR', 'INSTRUMEN', 'STUDIO/LOKASI', 'No. HP PENGAJAR', 'AKSI'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((teacher, index) => <tr key={teacher.id}>
          <td>{start + index}.</td><td className="teacher-account-id">{teacher.accountId}</td><th scope="row">{teacher.name}</th>
          <td>{teacherReferenceText(teacher.instruments, teacher.pendingInstrumentNames)}</td>
          <td>{teacherReferenceText(teacher.studios, teacher.pendingStudioNames)}</td><td className="teacher-phone">{formatParentPhone(teacher.phone)}</td>
          <td><div className="teacher-actions">{[{ type: 'detail', label: 'Detail Pengajar', icon: Eye }, { type: 'edit', label: 'Edit Pengajar', icon: SquarePen }].map(({ type, label, icon: Icon }) => <Button key={type} className="teacher-icon-button" aria-label={`${label}: ${teacher.name}, ${teacher.accountId}`} aria-haspopup="dialog" onClick={(event) => onAction(type, teacher.id, event.currentTarget)}>
            <Icon size={21} aria-hidden="true" /><span className="teacher-tooltip" role="tooltip">{label}</span>
          </Button>)}</div></td>
        </tr>) : <tr><td className="teacher-empty" colSpan={7}>Tidak ada pengajar yang sesuai dengan pencarian.</td></tr>}</tbody>
      </ResponsiveTable>
    </div>
    <footer className="teacher-table-footer"><p>Menampilkan {rows.length} dari {total} pengajar</p>
      <Pagination page={currentPage} pageCount={pageCount} onChange={onPageChange} label="Pagination data pengajar" />
    </footer>
  </>
}
