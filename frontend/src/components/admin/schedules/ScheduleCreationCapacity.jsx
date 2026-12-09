import { formatScheduleDate } from '@/utils/scheduleDates'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'

export default function ScheduleCreationCapacity({ form, request, locked }) {
  if (form.locationType === 'VISIT') return <p className="schedule-field-help">Visit tidak menggunakan tempat di Studio.</p>
  return <section className="schedule-creation-capacity" aria-labelledby="creation-capacity-title" aria-busy={request.status === 'loading'}>
    <h3 id="creation-capacity-title">Ketersediaan Studio</h3>
    {request.status === 'idle' && <p>Pilih tanggal, durasi, jam, dan Studio untuk memeriksa ketersediaan.</p>}
    <StudioRequestState request={request} label="ketersediaan Studio" onRetry={() => { if (!locked) request.load() }} />
    {request.data && <>
      <dl className="schedule-capacity-summary"><div><dt>Kapasitas Studio</dt><dd>{request.data.summary.capacity} siswa</dd></div><div><dt>Terisi</dt><dd>{request.data.summary.used} siswa</dd></div><div><dt>Tempat Tersedia</dt><dd>{request.data.summary.remaining} siswa</dd></div></dl>

      <p role="status" className={request.data.summary.remaining ? 'sr-only' : undefined}>{request.data.summary.remaining ? `${request.data.summary.remaining} tempat tersedia sepanjang sesi.` : 'Studio penuh pada waktu yang dipilih. Pilih waktu atau Studio lain sebelum menyimpan.'}</p>
      <details><summary>Lihat rincian kapasitas</summary><p>Jumlah terisi memakai angka tertinggi. Tempat tersedia memakai sisa paling sedikit selama sesi{form.scheduleType === 'recurring' ? ' pada seluruh tanggal pertemuan' : ''}.</p><ul>{request.data.rows.map((row) => <li key={`${row.date}:${row.startTime}`}>
        {formatScheduleDate(row.date)}, {row.startTime}–{row.endDate !== row.date ? `${formatScheduleDate(row.endDate)} ` : ''}{row.endTime} WITA: {row.studio.used} terisi, {row.studio.remaining} tempat tersedia.
      </li>)}</ul></details>
      <p>Ketersediaan dapat berubah. Jumlah maksimal siswa dalam sesi bukan pemesanan tempat Studio.</p>
    </>}
  </section>
}
