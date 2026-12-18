import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Eye, Info, ChevronDown, UserPlus, ArrowRightLeft, RefreshCw, Pencil, CircleX, X } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useApiResource } from '@/hooks/useApiResource'
import { scheduleApiError, scheduleStatusLabels, isActiveScheduleEnrollment, activeSessionEnrollments } from '@/services/schedules'
import { formatScheduleDate } from '@/utils/scheduleDates'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import ApiScheduleCapacity from './ApiScheduleCapacity'
import ScheduleHistory from './ScheduleHistory'
import ScheduleParticipants from './ScheduleParticipants'
import AddSessionStudent from './AddSessionStudent'
import TransferSessionStudent from './TransferSessionStudent'
import EnrollmentConfirmationDialog from './EnrollmentConfirmationDialog'
import { canChangeEnrollmentConfirmation } from '@/services/scheduleEnrollments'
import CancelScheduleDialog from './CancelScheduleDialog'
import { canCancelSession } from '@/services/scheduleCancellation'
import { scheduleEditVersion } from '@/services/scheduleEditing'
import { scheduleFormMessage } from '@/utils/creationCapacity'
import './addScheduleDialog.css'
import './detailScheduleDialog.css'

export function ScheduleDetails({ schedule, enrollmentId, reader, participantActions, participantForm, notice, confirmationAction }) {
  const participants = activeSessionEnrollments(schedule)
  const inactive = schedule.enrollments.filter(row => schedule.status === 'DIBATALKAN' || !isActiveScheduleEnrollment(row))
  const rows = [
    ...(schedule.seriesId ? [['Jenis Jadwal', 'Berulang mingguan']] : []),
    ['Instrumen', schedule.instrument], ['Pengajar', schedule.teacher],
    ['Tanggal', formatScheduleDate(schedule.date)],
    ['Jam', `${schedule.startTime}–${schedule.endDate !== schedule.date ? `${formatScheduleDate(schedule.endDate)} ` : ''}${schedule.endTime} WITA`],
    ['Durasi', `${schedule.durationMinutes} menit`], ['Studio/Lokasi', schedule.locationType === 'visit' ? 'Visit' : schedule.studio],
    ...(schedule.locationType === 'visit' ? [['Alamat Visit', schedule.visitAddress], ['Catatan Visit', schedule.locationNotes || 'Tidak tersedia']] : []),
    ['Status Jadwal', scheduleStatusLabels[schedule.status]],
  ]
  return <>
    <dl className="schedule-detail-list">{rows.map(([label, value]) => <div className="schedule-detail-row" key={label}><dt>{label}</dt><dd><span aria-hidden="true">:</span><span>{value}</span></dd></div>)}</dl>
    <section className="schedule-session-roster" aria-labelledby="session-students-title">
      <h3 id="session-students-title" tabIndex={-1}>Peserta Sesi</h3>
      <p className="schedule-roster-capacity" role="status">{schedule.status === 'DIBATALKAN' ? 'Sesi dibatalkan. Tidak ada peserta aktif.' : `${schedule.classUsed} dari ${schedule.classCapacity} tempat terisi. Tersedia ${schedule.classRemaining} tempat.`}</p>
      {participants.length > 1 && <p className="schedule-roster-help">Waktu dan lokasi berlaku untuk semua siswa.</p>}
      {enrollmentId && !schedule.enrollments.some(row => row.enrollmentId === enrollmentId) && <p role="status">Siswa yang dipilih tidak ditemukan. Muat ulang Detail.</p>}
      {participants.length ? <ScheduleParticipants enrollments={participants} enrollmentId={enrollmentId} confirmationAction={confirmationAction} /> : schedule.status !== 'DIBATALKAN' && <p>Belum ada peserta aktif.</p>}
      {participantActions}
      {notice && <p role="status">{notice}</p>}
      {participantForm}
      {inactive.length > 0 && <details className="schedule-inactive-participants"><summary><h4>Riwayat Peserta ({inactive.length})</h4><ChevronDown size={18} aria-hidden="true" /></summary>
        <ScheduleParticipants enrollments={inactive} enrollmentId={enrollmentId} canceledSession={schedule.status === 'DIBATALKAN'} />
      </details>}
    </section>
    <section className="schedule-detail-info" aria-labelledby="schedule-extra-title">
      <h3 id="schedule-extra-title"><Info size={21} aria-hidden="true" />Kapasitas Studio</h3>
      <ApiScheduleCapacity key={scheduleEditVersion(schedule)} slot={schedule} reader={reader} showClass={false} />
    </section>
    <ScheduleHistory key={scheduleEditVersion(schedule)} scheduleId={schedule.scheduleId} reader={reader} />
  </>
}

export default function DetailScheduleDialog({ scheduleId, enrollmentId, reader, onOpenChange, onEdit, returnFocusRef, onAfterClose, onEnrollmentChange }) {
  const fetcher = useCallback((options) => reader.detail(scheduleId, options), [reader, scheduleId])
  const request = useApiResource(fetcher, scheduleApiError)
  const [showEnrollment, setShowEnrollment] = useState(false), [enrollmentBusy, setEnrollmentBusy] = useState(false)
  const [showTransfer, setShowTransfer] = useState(false), [transferNotice, setTransferNotice] = useState('')
  const selectedEnrollment = request.data?.enrollments.find(row => row.enrollmentId === enrollmentId)
  const canTransfer = selectedEnrollment && isActiveScheduleEnrollment(selectedEnrollment) && ['DIBUKA', 'DITUTUP'].includes(request.data.status)
  const [showCancel, setShowCancel] = useState(false)
  const [confirmation, setConfirmation] = useState(null)
  const confirmationTrigger = useRef(null)
  const cancelTriggerRef = useRef(null)
  const focusRoster = useRef(false)
  useEffect(() => { if (request.status === 'success' && focusRoster.current) { focusRoster.current = false; document.getElementById('session-students-title')?.focus() } }, [request.status, request.data])
  async function reloadDetail() { reader.clear(); return request.load({ keepData: true }) }
  async function enrollmentChanged(result) {
    focusRoster.current = true
    const updated = await reloadDetail()
    await onEnrollmentChange?.([request.data, updated])
    if (result.observed) toast.info('Siswa sudah terdaftar pada sesi.', { description: 'Pendaftaran telah diperiksa. Tidak ada pendaftaran baru yang dibuat.' })
    else toast.success('Siswa berhasil ditambahkan ke sesi!', { description: 'Jadwal siswa lain tidak berubah. Pengiriman pesan belum dipastikan.' })
    if (!updated) toast.warning('Pendaftaran terverifikasi, tetapi Detail belum berhasil dimuat.', { description: 'Muat ulang Detail; jangan membuat sesi atau pendaftaran ulang.' })
  }
  async function transferChanged(result) {
    reader.clear()
    const checks = await Promise.allSettled([reader.detail(result.sourceScheduleId, { fresh: true }), reader.detail(result.targetScheduleId, { fresh: true }), reader.history(result.sourceScheduleId, { fresh: true }), reader.history(result.targetScheduleId, { fresh: true })])
    focusRoster.current = true
    const updated = await request.load({ keepData: true })
    await onEnrollmentChange?.([request.data, updated, result.target])
    setShowTransfer(false)
    setTransferNotice(result.student + ' berhasil dipindahkan.')
    toast.success('Siswa berhasil dipindahkan!')
    if (!updated || checks.some(row => row.status === 'rejected')) toast.warning('Pemindahan tersimpan, tetapi sebagian informasi belum berhasil dimuat. Muat ulang Detail; jangan pindahkan ulang.')
  }
  async function confirmationChanged(status) {
    const updated = await reloadDetail()
    await onEnrollmentChange?.(status === 'DIBATALKAN' ? [request.data, updated] : [])
    setConfirmation(null)
    toast.success('Konfirmasi siswa berhasil disimpan.')
    if (!updated) toast.warning('Detail belum berhasil dimuat. Pilih Muat Ulang Detail.')
  }
  async function cancellationChanged(result) {
    reader.clear()
    const history = await Promise.allSettled([reader.detail(scheduleId, { fresh: true }), reader.history(scheduleId, { fresh: true })])
    focusRoster.current = true
    const updated = await request.load({ keepData: true })
    await onEnrollmentChange?.([request.data, updated])
    setShowCancel(false)
    if (updated?.status === 'DIBATALKAN') { setShowEnrollment(false); setShowTransfer(false) }
    if (result.saved) toast.success('Sesi berhasil dibatalkan.')
    else toast.info(updated?.status === 'DIBATALKAN' ? 'Sesi sudah berstatus Dibatalkan.' : 'Status sesi sudah diperiksa. Hasil pembatalan belum pasti.')
    if (!updated || history.some(row => row.status === 'rejected')) toast.warning('Sebagian informasi belum dimuat. Muat ulang Detail dan riwayat; jangan batalkan ulang.')
  }
  return <Dialog open onOpenChange={(open) => { if (!enrollmentBusy) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog detail-schedule-dialog" closeLabel="Tutup modal Detail Jadwal"
      onCloseAutoFocus={(event) => { event.preventDefault(); const trigger = returnFocusRef.current; (trigger?.isConnected ? trigger : document.getElementById('schedule-period-date'))?.focus(); onAfterClose?.() }}>
      <header className="schedule-dialog-header schedule-detail-header"><span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Jadwal</DialogTitle><DialogDescription className="schedule-dialog-description">Informasi jadwal les dan siswa.</DialogDescription></div>
      </header>
      <StudioRequestState request={{ ...request, error: scheduleFormMessage(request.error) }} label="detail jadwal" />
      {request.data && <>
        <div className="schedule-detail-tools"><Button variant="outline" className="schedule-cancel" disabled={enrollmentBusy} onClick={reloadDetail}><RefreshCw aria-hidden="true" />Muat Ulang Detail</Button></div>
        <ScheduleDetails schedule={request.data} enrollmentId={enrollmentId} reader={reader} notice={transferNotice}
          confirmationAction={{
            canChange: row => !enrollmentBusy && request.status === 'success' && canChangeEnrollmentConfirmation(request.data, row),
            open: (row, trigger) => {
              confirmationTrigger.current = trigger
              setConfirmation({ schedule: request.data, participant: row })
            },
          }}
          participantActions={<><div className="schedule-session-actions">
            <Button variant="default" className="schedule-save" disabled={enrollmentBusy || request.status !== 'success' || request.data.status !== 'DIBUKA'} aria-expanded={showEnrollment} aria-controls="session-enrollment-area" onClick={() => { setShowTransfer(false); setShowEnrollment(!showEnrollment) }}><UserPlus aria-hidden="true" />{showEnrollment ? 'Tutup Form Penambahan Siswa' : 'Tambah Siswa ke Sesi'}</Button>
            <Button variant="outline" className="schedule-cancel" disabled={enrollmentBusy || request.status !== 'success' || !canTransfer} aria-expanded={showTransfer} aria-controls="session-transfer-area" aria-describedby={!enrollmentId ? 'participant-transfer-help' : undefined} onClick={() => { setShowEnrollment(false); setShowTransfer(!showTransfer) }}><ArrowRightLeft aria-hidden="true" />{showTransfer ? 'Tutup Form Pemindahan' : 'Pindahkan Siswa'}</Button>
          </div>{!enrollmentId && <p id="participant-transfer-help" className="schedule-roster-help">Untuk memindahkan siswa, buka Detail pada baris namanya.</p>}</>}
          participantForm={<><div id="session-transfer-area">{showTransfer && request.status === 'success' && <TransferSessionStudent schedule={request.data} enrollmentId={enrollmentId} reader={reader} onBusyChange={setEnrollmentBusy} onChanged={transferChanged} />}</div>
            <div id="session-enrollment-area">{showEnrollment && request.status === 'success' && <AddSessionStudent schedule={request.data} onBusyChange={setEnrollmentBusy} onChanged={enrollmentChanged} />}</div></>}
        />
      </>}
      <footer className="schedule-dialog-footer schedule-detail-footer">
        <Button ref={cancelTriggerRef} variant="destructive" disabled={enrollmentBusy || request.status !== 'success' || !canCancelSession(request.data)} aria-haspopup="dialog" onClick={() => setShowCancel(true)}><CircleX aria-hidden="true" />Batalkan Sesi</Button>
        <div className="schedule-footer-actions"><DialogClose asChild><Button variant="outline" className="schedule-cancel" disabled={enrollmentBusy}><X aria-hidden="true" />Tutup</Button></DialogClose>
          <Button variant="default" className="schedule-save" disabled={enrollmentBusy || request.data?.status === 'DIBATALKAN'} onClick={onEdit}><Pencil aria-hidden="true" />Edit Jadwal</Button>
        </div>
      </footer>
      {confirmation && <EnrollmentConfirmationDialog {...confirmation} triggerRef={confirmationTrigger}
        onBusyChange={setEnrollmentBusy} onChanged={confirmationChanged} onClose={() => setConfirmation(null)} />}
      {showCancel && request.data && <CancelScheduleDialog scheduleId={scheduleId} reader={reader} triggerRef={cancelTriggerRef} onBusyChange={setEnrollmentBusy} onChanged={cancellationChanged} onOpenChange={setShowCancel} />}
    </DialogContent>
  </Dialog>
}
