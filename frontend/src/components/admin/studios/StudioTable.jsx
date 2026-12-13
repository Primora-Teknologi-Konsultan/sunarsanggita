import ResponsiveTable from '@/components/admin/ResponsiveTable'
import { Eye, SquarePen, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Pagination from '@/components/admin/Pagination'

export default function StudioTable({ pagination, onPageChange, onAction, emptyMessage = 'Tidak ada studio yang sesuai dengan pencarian.' }) {
  const { rows, total, start, end, currentPage, pageCount } = pagination
  return <>
    <p className="sr-only" role="status">{total} studio ditemukan. Menampilkan {start} sampai {end}. Halaman {currentPage} dari {pageCount}.</p>
    <div className="student-table-scroll" role="region" aria-label="Tabel studio, geser untuk kolom lainnya" tabIndex={0}>
      <ResponsiveTable labels={["No.","Nama Studio","Lokasi","Kapasitas Maksimal","Aksi"]} className="student-table studio-table"><caption className="sr-only">Studio fisik, lokasi dan kapasitas maksimal per slot</caption>
        <thead><tr>{['No.', 'NAMA STUDIO', 'LOKASI', 'KAPASITAS MAKSIMAL', 'AKSI'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((studio, index) => <tr key={studio.id}>
          <td>{start + index}.</td><th scope="row">{studio.name}<span className="studio-status-label">Status: {studio.isActive ? 'Aktif' : 'Nonaktif'}</span></th><td>{studio.location}</td>
          <td><div className="studio-max-capacity"><Users size={23} aria-hidden="true" /><div><strong>{studio.maxCapacity} Siswa</strong><span>Per slot</span></div></div></td>
          <td><div className="student-row-actions">{[{ type: 'detail', label: 'Detail Studio', icon: Eye }, { type: 'edit', label: 'Edit Studio', icon: SquarePen }].map(({ type, label, icon: Icon }) => <Button key={type} className="student-icon-button" aria-label={`${label}: ${studio.name}`} aria-haspopup="dialog" onClick={(event) => onAction(type, studio.id, event.currentTarget)}>
            <Icon size={21} aria-hidden="true" /><span className="student-tooltip" role="tooltip">{label}</span>
          </Button>)}</div></td>
        </tr>) : <tr><td className="student-empty" colSpan={5}>{emptyMessage}</td></tr>}</tbody>
      </ResponsiveTable>
    </div>
    <footer className="student-table-footer"><p>Menampilkan {rows.length} dari {total} studio</p><Pagination page={currentPage} pageCount={pageCount} onChange={onPageChange} label="Pagination data studio" /></footer>
  </>
}
