import { useEffect, useRef, useState } from 'react'
import { ClipboardCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import ScheduleFormField from './ScheduleFormField'
import { changeEnrollmentConfirmation, manualConfirmationLabels } from '@/services/scheduleEnrollments'
import { formatScheduleDate } from '@/utils/scheduleDates'

const options = Object.entries(manualConfirmationLabels).map(([value, label]) => ({ value, label }))

export default function EnrollmentConfirmationDialog({ schedule, participant, triggerRef, onBusyChange, onChanged, onClose }) {
  const [status, setStatus] = useState(participant.confirmationStatus)
  const [reviewing, setReviewing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null)
  const pending = useRef(false)
  const reviewTitle = useRef(null)
  const locked = failure?.uncertain || failure?.needsRefresh

  useEffect(() => {
    if (reviewing) reviewTitle.current?.focus()
  }, [reviewing])

  async function submit(event) {
    event.preventDefault()
    if (pending.current || locked || status === participant.confirmationStatus) return
    if (status === 'DIBATALKAN' && !reviewing) {
      setFailure(null)
      setReviewing(true)
      return
    }
    pending.current = true
    setBusy(true)
    setFailure(null)
    onBusyChange(true)
    try {
      const result = await changeEnrollmentConfirmation(schedule, participant, status)
      if (result.saved) {
        try { await onChanged(status) }
        catch { setFailure({ needsRefresh: true, error: 'Konfirmasi sudah tersimpan. Kembali dan muat ulang Detail untuk melihat hasilnya.' }) }
      } else if (result.error) setFailure(result)
    } finally {
      pending.current = false
      setBusy(false)
      onBusyChange(false)
    }
  }

  function back() {
    if (!reviewing || locked) onClose()
    else {
      setReviewing(false)
      setFailure(null)
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !pending.current) onClose() }}>
    <DialogContent className="add-schedule-dialog enrollment-confirmation-dialog" closeLabel="Tutup ubah konfirmasi"
      onEscapeKeyDown={event => { if (pending.current) event.preventDefault() }}
      onInteractOutside={event => { if (pending.current) event.preventDefault() }}
      onCloseAutoFocus={event => {
        event.preventDefault()
        const trigger = triggerRef.current
        const target = trigger?.isConnected && !trigger.disabled ? trigger : document.getElementById('session-students-title')
        target?.focus()
      }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><ClipboardCheck size={36} aria-hidden="true" /></span>
        <div>
          <DialogTitle ref={reviewTitle} tabIndex={-1} className="schedule-dialog-title">{reviewing ? 'Batalkan Keikutsertaan Siswa?' : 'Ubah Konfirmasi'}</DialogTitle>
          <DialogDescription className="schedule-dialog-description">{reviewing ? 'Pembatalan hanya berlaku pada peserta dan pertemuan ini.' : 'Perbarui rencana kehadiran siswa untuk sesi ini.'}</DialogDescription>
        </div>
      </header>
      <form onSubmit={submit} aria-busy={busy}>
        <div className="schedule-detail-info enrollment-confirmation-summary">
          <p><strong>{participant.student}</strong></p>
          <p>{schedule.instrument}</p>
          <p>{formatScheduleDate(schedule.date)}, {schedule.startTime}–{schedule.endDate !== schedule.date ? formatScheduleDate(schedule.endDate) + ' ' : ''}{schedule.endTime} WITA</p>
        </div>
        {reviewing ? <p>Kuota siswa akan dilepas dan notifikasi pembatalan dipicu. Peserta lain dan pertemuan rutin berikutnya tetap berjalan. Keikutsertaan tidak dapat dipulihkan melalui Ubah Konfirmasi.</p>
          : <ScheduleFormField name="enrollment-confirmation" label="Status Konfirmasi" placeholder="Pilih status"
              options={options} value={status} disabled={busy || locked} onChange={(_, value) => { setStatus(value); setFailure(null) }} />}
        {failure && <p className="schedule-form-error" role="alert">{failure.error}</p>}
        <footer className="schedule-dialog-footer">
          <Button variant="outline" disabled={busy} onClick={back}>Kembali</Button>
          <Button type="submit" variant={reviewing ? 'destructive' : 'default'} loading={busy} loadingText="Menyimpan..."
            disabled={locked || status === participant.confirmationStatus}>{reviewing ? 'Ya, Batalkan Keikutsertaan' : 'Simpan Konfirmasi'}</Button>
        </footer>
      </form>
    </DialogContent>
  </Dialog>
}
