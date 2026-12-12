import { Fragment } from 'react'
import ResponsiveTable from '@/components/admin/ResponsiveTable'
import StatusBadge from '@/components/admin/StatusBadge'
import Pagination from '@/components/admin/Pagination'
import { confirmationTypes, notificationChannels, recipientLabels } from '@/services/scheduleConfirmations'
import { notificationStatusLabels } from '@/services/notifications'
import { formatScheduleTimestamp } from '@/utils/scheduleDates'

function Timestamp({ value }) { return <time dateTime={value}>{formatScheduleTimestamp(value)} WITA</time> }
export default function ConfirmationTable({ pagination, matching, onPageChange, reminder = false, emptyMessage, embedded = false }) {
  const { rows, total, start, end, currentPage, pageCount } = pagination
  const titleId = reminder ? 'reminder-title' : 'confirmation-history-title'
  const labels = reminder ? ['Siswa', 'Penerima', 'Jadwal Les', 'Waktu Pengingat', 'Pengiriman'] : ['Siswa', 'Jenis', 'Penerima', 'Jadwal', 'Waktu Pesan', 'Pengiriman']
  const Container = embedded ? Fragment : 'section'
  return <Container {...(embedded ? {} : { className: 'confirmation-table-card', 'aria-labelledby': titleId })}>
    {!embedded && <h2 id={titleId}>{reminder ? 'Daftar Pengingat' : 'Riwayat Konfirmasi Jadwal'}</h2>}
    <p className="sr-only" role="status">{total} pesan dimuat. Menampilkan {start} sampai {end}. Halaman {currentPage} dari {pageCount}.</p>
    <div className="confirmation-table-scroll" role="region" aria-label="Tabel riwayat pemberitahuan" tabIndex={0}>
      <ResponsiveTable labels={labels} className={'confirmation-table' + (reminder ? ' reminder-table' : '')}>
        <caption className="sr-only">{reminder ? 'Pengingat per penerima. Waktu pengingat mengikuti catatan pesan dalam WITA.' : 'Pemberitahuan jadwal per penerima. Status pengiriman terpisah dari konfirmasi siswa.'}</caption>
        <thead><tr>{labels.map(label => <th key={label} scope="col">{label.toLocaleUpperCase('id-ID')}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map(row => <tr key={row.id}>{[
          <th key="student" scope="row">{row.student || '—'}{row.answer && <span className="confirmation-secondary">Konfirmasi siswa: {row.answer}</span>}</th>,
          !reminder && <td key="type">{confirmationTypes[row.type]}</td>,
          <td key="recipient">{recipientLabels[row.recipient]}<span className="confirmation-secondary">{row.recipientName || 'Nama belum tersedia'}</span></td>,
          <td key="schedule">{row.schedule ? <><Timestamp value={row.schedule.startsAt} /><span className="confirmation-secondary">Selesai: <Timestamp value={row.schedule.endsAt} /></span>
            <span className="confirmation-secondary">{[row.schedule.instrument, row.schedule.teacher, row.schedule.location].filter(Boolean).join(' · ') || 'Rincian belum tersedia'}</span>
            <span className="confirmation-secondary">Status sesi: {row.schedule.status}</span></> : 'Jadwal belum tersedia'}</td>,
          <td key="time"><span className="confirmation-secondary">{reminder ? 'Waktu pengingat' : 'Dijadwalkan'}</span><Timestamp value={row.scheduledAt} />
            {row.sentAt ? <><span className="confirmation-secondary">Dikirim</span><Timestamp value={row.sentAt} /></> : <span className="confirmation-secondary">{row.status === 'TERKIRIM' ? 'Waktu kirim belum tersedia' : row.status === 'DIPROSES' ? 'Sedang diproses' : 'Belum terkirim'}</span>}</td>,
          <td key="status"><StatusBadge status={notificationStatusLabels[row.status]} /><span className="confirmation-secondary">Kanal: {notificationChannels[row.channel]}</span></td>,
        ].filter(Boolean)}</tr>) : <tr><td colSpan={labels.length} className="confirmation-empty"><h3>{matching ? 'Pesan belum berhasil dimuat' : emptyMessage || 'Belum ada pemberitahuan yang sesuai'}</h3></td></tr>}</tbody>
      </ResponsiveTable>
    </div>
    <footer className="confirmation-footer"><p>Menampilkan {start}–{end} dari {total} {reminder ? 'pengingat' : 'pesan'} yang dimuat</p><Pagination page={currentPage} pageCount={pageCount} onChange={onPageChange} label={reminder ? 'Pagination pengingat' : 'Pagination konfirmasi jadwal'} /></footer>
  </Container>
}
