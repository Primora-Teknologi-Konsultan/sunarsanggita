import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Eye, Info } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useApiResource } from '@/hooks/useApiResource'
import { scheduleApiError, scheduleStatusLabels, confirmationLabels } from '@/services/schedules'
import { formatScheduleDate } from '@/utils/scheduleDates'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import ApiScheduleCapacity from './ApiScheduleCapacity'
import ScheduleHistory from './ScheduleHistory'
import AddSessionStudent from './AddSessionStudent'
import './addScheduleDialog.css'
import './detailScheduleDialog.css'

export function ScheduleDetails({ schedule, enrollmentId, reader }) {
  const enrollment = schedule.enrollments.find((row) => row.enrollmentId === enrollmentId)
  const rows = [
    ['Nama Siswa', enrollment ? enrollment.student : enrollmentId ? 'Enrollment yang dipilih tidak ditemukan pada detail terbaru.' : schedule.enrollments.length ? 'Pilih baris enrollment untuk melihat siswa terkait.' : 'Belum ada enrollment siswa'],
    ...(schedule.seriesId ? [['Jenis Jadwal', 'Berulang mingguan']] : []), ['Instrumen', schedule.instrument], ['Pengajar', schedule.teacher],
    ['Tanggal', formatScheduleDate(schedule.date)], ['Jam', `${schedule.startTime}–${schedule.endDate !== schedule.date ? `${formatScheduleDate(schedule.endDate)} ` : ''}${schedule.endTime} WITA`],
    ['Durasi', `${schedule.durationMinutes} menit`], ['Studio/Lokasi', schedule.locationType === 'visit' ? 'Visit' : schedule.studio],
    ...(schedule.locationType === 'visit' ? [['Alamat Visit', schedule.visitAddress], ['Catatan Visit', schedule.locationNotes || 'Tidak tersedia']] : []),
    ['Status Jadwal', scheduleStatusLabels[schedule.status]], ['Konfirmasi Enrollment', enrollment ? confirmationLabels[enrollment.confirmationStatus] : 'Tidak tersedia'],
    ['Kapasitas Kelas', `${schedule.classUsed}/${schedule.classCapacity} siswa aktif; sisa ${schedule.classRemaining}`],
  ]
  return <>
    <dl className="schedule-detail-list">{rows.map(([label, value]) => <div className="schedule-detail-row" key={label}><dt>{label}</dt><dd><span aria-hidden="true">:</span><span>{value}</span></dd></div>)}</dl>
    <section className="schedule-session-roster" aria-labelledby="session-students-title"><h3 id="session-students-title" tabIndex={-1}>Siswa pada Sesi Ini</h3><p role="status">{schedule.classUsed} siswa aktif / kapasitas sesi {schedule.classCapacity}; sisa {schedule.classRemaining} tempat kelas.</p>{schedule.enrollments.length ? <ul>{schedule.enrollments.map((row) => <li key={row.enrollmentId}>{row.student} — {confirmationLabels[row.confirmationStatus]}{row.confirmationStatus === 'DIBATALKAN' ? ' (tidak menggunakan kuota aktif)' : ''}</li>)}</ul> : <p>Belum ada enrollment siswa.</p>}</section>
    <section className="schedule-detail-info" aria-labelledby="schedule-extra-title"><h3 id="schedule-extra-title"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
      <p>{schedule.enrollments.length > 1 ? `Slot bersama: ${schedule.enrollments.length} enrollment tercatat, ${schedule.classUsed} aktif. Data waktu, pengajar, instrumen dan lokasi merupakan informasi slot bersama.` : 'Detail slot dipisahkan dari status konfirmasi enrollment siswa.'}</p>
      <ApiScheduleCapacity slot={schedule} reader={reader} showClass={false} />
      {schedule.locationType !== 'visit' && <p>Kapasitas fisik hanya menunjukkan interval 30 menit yang tercantum, mencakup jadwal ini dan jadwal lain. Bukan jaminan ketersediaan seluruh durasi atau validasi Edit.</p>}
    </section>
    <ScheduleHistory scheduleId={schedule.scheduleId} reader={reader} />
  </>
}

export default function DetailScheduleDialog({ scheduleId, enrollmentId, reader, onOpenChange, onEdit, returnFocusRef, onAfterClose, onEnrollmentChange }) {
  const fetcher = useCallback((options) => reader.detail(scheduleId, options), [reader, scheduleId])
  const request = useApiResource(fetcher, scheduleApiError)
  const [showEnrollment, setShowEnrollment] = useState(false), [enrollmentBusy, setEnrollmentBusy] = useState(false)
  const focusRoster = useRef(false)
  useEffect(() => { if (request.status === 'success' && focusRoster.current) { focusRoster.current = false; document.getElementById('session-students-title')?.focus() } }, [request.status, request.data])
  async function reloadDetail() { reader.clear(); return request.load({ keepData: true }) }
  async function enrollmentChanged(result) {
    focusRoster.current = true
    const updated = await reloadDetail()
    await onEnrollmentChange?.()
    if (result.observed) toast.info('Siswa sudah terdaftar pada sesi.', { description: 'Diverifikasi melalui GET; tidak ada POST ulang.' })
    else toast.success('Siswa berhasil ditambahkan ke sesi!', { description: 'Sesi dan enrollment siswa lain tetap dipertahankan. Status pengiriman pesan belum diverifikasi.' })
    if (!updated) toast.warning('Pendaftaran terverifikasi, tetapi Detail belum berhasil dimuat.', { description: 'Muat ulang Detail; jangan membuat sesi atau pendaftaran ulang.' })
  }
  return <Dialog open onOpenChange={(open) => { if (!enrollmentBusy) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog detail-schedule-dialog" closeLabel="Tutup modal Detail Jadwal"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus(); onAfterClose?.() }}>
      <header className="schedule-dialog-header schedule-detail-header"><span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Jadwal</DialogTitle><DialogDescription className="schedule-dialog-description">Informasi slot dan enrollment siswa dari API</DialogDescription></div>
      </header>
      <StudioRequestState request={request} label="detail jadwal" />
      {request.data && <><ScheduleDetails schedule={request.data} enrollmentId={enrollmentId} reader={reader} /><div className="schedule-session-actions"><Button className="schedule-cancel" disabled={enrollmentBusy} onClick={reloadDetail}>Muat Ulang Detail</Button><Button className="schedule-save" disabled={enrollmentBusy || request.status !== 'success'} aria-expanded={showEnrollment} aria-controls="session-enrollment-area" onClick={() => setShowEnrollment(!showEnrollment)}>{showEnrollment ? 'Tutup Form Penambahan Siswa' : 'Tambah Siswa ke Sesi'}</Button></div><div id="session-enrollment-area">{showEnrollment && request.status === 'success' && <AddSessionStudent schedule={request.data} onBusyChange={setEnrollmentBusy} onChanged={enrollmentChanged} />}</div></>}
      <footer className="schedule-dialog-footer schedule-detail-footer"><DialogClose asChild><Button className="schedule-cancel" disabled={enrollmentBusy}>Tutup</Button></DialogClose><Button className="schedule-save" disabled={enrollmentBusy} onClick={onEdit}>Edit Jadwal</Button></footer>
    </DialogContent>
  </Dialog>
}
