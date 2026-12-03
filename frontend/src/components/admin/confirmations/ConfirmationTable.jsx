import ResponsiveTable from '@/components/admin/ResponsiveTable'
import StatusBadge from '@/components/admin/StatusBadge'
import Pagination from '@/components/admin/Pagination'
import { confirmationDeliveryTime, formatConfirmationTime } from '@/utils/confirmations'


export default function ConfirmationTable({ pagination, hasHistory, onPageChange }) {
  const { rows, total, start, end, currentPage, pageCount } = pagination
  return <section className="confirmation-table-card" aria-labelledby="confirmation-history-title">
    <h2 id="confirmation-history-title">Riwayat Konfirmasi Jadwal</h2>
    <p className="sr-only" role="status">{total} konfirmasi ditemukan. Menampilkan {start} sampai {end}. Halaman {currentPage} dari {pageCount}.</p>
    <div className="confirmation-table-scroll" role="region" aria-label="Tabel riwayat konfirmasi, geser untuk kolom lainnya" tabIndex={0}>
      <ResponsiveTable labels={["Siswa","Jenis","Penerima","Waktu Pengiriman","Status"]} className="confirmation-table"><caption className="sr-only">Riwayat simulasi pengiriman konfirmasi per penerima</caption>
        <thead><tr>{['SISWA', 'JENIS', 'PENERIMA', 'WAKTU PENGIRIMAN', 'STATUS'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map((row) => {
          const time = confirmationDeliveryTime(row)
          return <tr key={row.id}><th scope="row">{row.studentName}</th><td>{row.type}</td><td>{row.recipientType}</td>
            <td>{time ? <time dateTime={time}>{formatConfirmationTime(time)}</time> : '—'}</td>
            <td><StatusBadge status={row.status} /></td></tr>
        }) : <tr><td colSpan={5} className="confirmation-empty">{hasHistory ? 'Tidak ada konfirmasi yang sesuai dengan pencarian.' : <><h3>Belum ada konfirmasi jadwal</h3><p>Riwayat konfirmasi akan muncul setelah jadwal les berhasil ditambahkan atau diperbarui.</p></>}</td></tr>}</tbody>
      </ResponsiveTable>
    </div>
    <footer className="confirmation-footer"><p>Menampilkan {rows.length} dari {total} konfirmasi</p><Pagination page={currentPage} pageCount={pageCount} onChange={onPageChange} label="Pagination konfirmasi jadwal" /></footer>
  </section>
}
