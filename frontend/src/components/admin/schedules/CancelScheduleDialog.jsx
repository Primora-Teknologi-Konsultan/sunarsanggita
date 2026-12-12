import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, CircleX } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { useApiResource } from '@/hooks/useApiResource'
import { activeSessionEnrollments } from '@/services/schedules'
import { cancelSharedSession, canCancelSession, cancellationError, inspectSessionCancellation, sessionCancellationLock } from '@/services/scheduleCancellation'
import { formatScheduleDate } from '@/utils/scheduleDates'
import './cancelScheduleDialog.css'

export default function CancelScheduleDialog({ scheduleId, reader, onOpenChange, onChanged, onBusyChange, triggerRef }) {
  const fetcher = useCallback(options => reader.detail(scheduleId, { ...options, fresh: true }), [reader, scheduleId])
  const request = useApiResource(fetcher, cancellationError)
  const [reason, setReason] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const [locked, setLocked] = useState(() => Boolean(sessionCancellationLock(scheduleId))), [inspection, setInspection] = useState(null)
  const pending = useRef(false), reasonRef = useRef(null)
  const participants = request.data ? activeSessionEnrollments(request.data) : []
  const available = request.status === 'success' && canCancelSession(request.data)
  useEffect(() => { if (request.status === 'success') reasonRef.current?.focus() }, [request.status])
  async function run(operation) {
    if (pending.current) return
    pending.current = true; setBusy(true); onBusyChange(true)
    try { await operation() } catch (failure) { setError(cancellationError(failure).error) }
    finally { pending.current = false; setBusy(false); onBusyChange(false) }
  }
  function submit(event) {
    event.preventDefault()
    if (busy || pending.current || locked || !available) return
    if (reason.trim().length < 3 || reason.trim().length > 500) { setError('Isi alasan pembatalan sepanjang 3–500 karakter.'); reasonRef.current?.focus(); return }
    void run(async () => {
      setError('')
      const result = await cancelSharedSession(request.data, reason)
      if (result.saved || result.observed) {
        setLocked(true)
        try { await onChanged(result) }
        catch { setError('Status sesi sudah dibatalkan, tetapi tampilan belum diperbarui. Muat ulang Detail; jangan batalkan ulang.') }
      } else { setError(result.error); if (result.uncertain) setLocked(true) }
    })
  }
  function inspect() {
    void run(async () => {
      const result = await inspectSessionCancellation(scheduleId)
      setInspection(result)
    })
  }
  return <Dialog open onOpenChange={open => { if (!busy) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog cancel-schedule-dialog" closeLabel="Tutup konfirmasi pembatalan"
      onEscapeKeyDown={event => { if (busy) event.preventDefault() }}
      onInteractOutside={event => { if (busy) event.preventDefault() }}
      onCloseAutoFocus={event => { event.preventDefault(); const trigger = triggerRef.current; (trigger?.isConnected && !trigger.disabled ? trigger : document.getElementById('session-students-title') || document.getElementById('schedule-period-date'))?.focus() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><CircleX size={36} aria-hidden="true" /></span><div>
        <DialogTitle className="schedule-dialog-title">Batalkan Seluruh Sesi?</DialogTitle>
        <DialogDescription className="schedule-dialog-description">Seluruh peserta terdampak. Riwayat tetap tersimpan.</DialogDescription>
      </div></header>
      <StudioRequestState request={request} label="sesi yang akan dibatalkan" />
      {request.data && <form onSubmit={submit} noValidate aria-busy={busy}>
        <section className="cancel-session-summary" aria-labelledby="cancel-session-summary-title">
          <h3 id="cancel-session-summary-title">Pertemuan yang Dibatalkan</h3>
          <p>{formatScheduleDate(request.data.date)}, {request.data.startTime}–{request.data.endDate !== request.data.date ? formatScheduleDate(request.data.endDate) + ' ' : ''}{request.data.endTime} WITA</p>
          <p>{request.data.teacher} · {request.data.instrument}</p>
          <p>{request.data.locationType === 'visit' ? 'Visit — ' + request.data.visitAddress : request.data.studio}</p>
          {request.data.seriesId && <p>Hanya pertemuan ini. Pertemuan mingguan lainnya tetap.</p>}
        </section>
        <section aria-labelledby="cancel-participants-title"><h3 id="cancel-participants-title">{participants.length} Peserta Terdampak</h3>
          {participants.length ? <ul>{participants.map(row => <li key={row.enrollmentId}>{row.student}</li>)}</ul> : <p>Tidak ada peserta aktif.</p>}
        </section>
        {!available && <p role="status">{request.data.status === 'DIBATALKAN' ? 'Sesi ini sudah dibatalkan.' : 'Pembatalan hanya tersedia untuk sesi yang masih aktif.'}</p>}
        <div className="schedule-form-field"><label htmlFor="cancel-session-reason">Alasan Pembatalan <span aria-hidden="true">*</span></label>
          <textarea ref={reasonRef} id="cancel-session-reason" required maxLength={500} value={reason} disabled={busy || locked || !available}
            onChange={event => { setReason(event.target.value); setError('') }} aria-invalid={Boolean(error && (reason.trim().length < 3 || reason.trim().length > 500))} aria-describedby={error ? 'cancel-reason-help cancel-session-error' : 'cancel-reason-help'} />
          <p id="cancel-reason-help" className="schedule-field-help">Isi alasan singkat, 3–500 karakter.</p>
        </div>
        {error && <><p id="cancel-session-error" className="schedule-form-error" role="alert">{error}</p>{!locked && <Button type="button" variant="outline" className="schedule-cancel" disabled={busy} onClick={() => { reader.clear(); void request.load() }}>Muat Ulang Sesi</Button>}</>}
        {locked && <div className="cancel-session-inspection"><p role="status">Pembatalan ulang dikunci. Periksa status sesi dan riwayatnya.</p>
          <Button type="button" variant="outline" className="schedule-cancel" disabled={busy} onClick={inspect}>{busy ? 'Memeriksa...' : 'Periksa Hasil Pembatalan'}</Button>
          {inspection && <><p role="status">{inspection.message}</p><Button type="button" variant="outline" className="schedule-cancel" disabled={busy} onClick={() => void run(() => onChanged({ scheduleId, observed: true, uncertain: !inspection.canceled }))}>Lihat Jadwal Saat Ini</Button></>}
        </div>}
        {busy && <p role="status"><LoadingSpinner /> Sedang memproses pembatalan. Mohon tunggu.</p>}
        <footer className="schedule-dialog-footer">
          <Button type="button" variant="outline" className="schedule-cancel" disabled={busy} onClick={() => onOpenChange(false)}><ChevronLeft aria-hidden="true" />Kembali</Button>
          <Button type="submit" variant="destructive" className="cancel-session-confirm" disabled={busy || locked || !available}>{busy && <LoadingSpinner />}{busy ? 'Membatalkan...' : 'Ya, Batalkan Sesi'}</Button>
        </footer>
      </form>}
    </DialogContent>
  </Dialog>
}
