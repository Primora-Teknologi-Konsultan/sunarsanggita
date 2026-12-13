import { useCallback, useRef, useState } from 'react'
import { Trash2, MapPinOff, MapPin } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useApiResource } from '@/hooks/useApiResource'
import { deactivateStudio, deleteStudio, reactivateStudio, getStudioScheduleBlockers, studioActionError, studioScheduleCheckError } from '@/services/studioActions'

export default function StudioActionDialog({ action, studio, onDismiss, onChanged, triggerRef, fallbackFocusRef }) {
  const deleting = action === 'delete'
  const reactivating = action === 'reactivate'
  const deactivating = action === 'deactivate'
  const label = deleting ? 'Hapus Permanen' : reactivating ? 'Aktifkan Kembali' : 'Nonaktifkan'
  const Icon = deleting ? Trash2 : reactivating ? MapPin : MapPinOff
  const [failure, setFailure] = useState(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false), cancelRef = useRef(null)
  const checkSchedules = useCallback(options => !deactivating ? null : getStudioScheduleBlockers(studio.id, options), [deactivating, studio.id])
  const schedules = useApiResource(checkSchedules, studioScheduleCheckError)
  const blocked = deactivating && (schedules.status !== 'success' || schedules.data.activeSlots > 0 || schedules.data.activeSeries > 0 || failure?.checkFailed)

  async function submit(event) {
    event.preventDefault()
    if (pending.current || blocked || failure?.uncertain) return
    pending.current = true
    setBusy(true)
    setFailure(null)
    try {
      if (deleting) {
        await deleteStudio(studio.id)
        onChanged(null)
      } else if (reactivating) {
        onChanged(await reactivateStudio(studio.id))
      } else {
        const result = await deactivateStudio(studio.id)
        if (result.studio) onChanged(result.studio)
        else if (result.blockers) schedules.accept(result.blockers)
        else setFailure(result)
      }
    } catch (error) {
      setFailure(studioActionError(error))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function recheck() {
    if (pending.current) return
    setFailure(null)
    void schedules.load()
  }

  return <Dialog open onOpenChange={open => { if (!open && !pending.current) onDismiss() }}>
    <DialogContent className="add-schedule-dialog studio-action-dialog" closeLabel="Tutup konfirmasi tindakan studio"
      onOpenAutoFocus={event => { event.preventDefault(); cancelRef.current?.focus() }}
      onCloseAutoFocus={event => {
        event.preventDefault()
        const trigger = triggerRef.current
        const target = trigger?.isConnected ? trigger : fallbackFocusRef.current
        target?.focus()
      }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Icon size={40} aria-hidden="true" /></span>
        <div>
          <DialogTitle className="schedule-dialog-title">{label} Studio?</DialogTitle>
          <DialogDescription className="schedule-dialog-description">
            {deleting ? <><strong>{studio.name}</strong> akan dihapus permanen jika tidak dipakai pada jadwal. Penempatan pengajar pada studio ini juga akan terhapus dan studio tidak lagi tersedia.</>
              : reactivating ? <><strong>{studio.name}</strong> kembali tersedia untuk jadwal dan penempatan pengajar. Jadwal dan pendaftaran yang dibatalkan tetap dibatalkan.</>
              : <><strong>{studio.name}</strong> tidak dapat dipilih untuk jadwal atau penempatan baru dan tidak muncul pada ketersediaan studio. Penempatan pengajar dan riwayat jadwal tetap tersimpan.</>}
          </DialogDescription>
        </div>
      </header>
      <form onSubmit={submit} aria-busy={busy || deactivating && schedules.status === 'loading'}>
        {deactivating && <>
          {schedules.status === 'loading' && <p role="status">Memeriksa jadwal Studio...</p>}
          {schedules.status === 'error' && <p className="schedule-form-error" role="alert">{schedules.error}</p>}
          {schedules.data?.activeSlots > 0 && <p className="schedule-form-error" role="status">
            Masih ada {schedules.data.activeSlots} sesi aktif yang belum selesai. Sesuaikan jadwal terlebih dahulu.
          </p>}
          {schedules.data?.activeSeries > 0 && <p className="schedule-form-error" role="status">
            Studio masih dirujuk oleh {schedules.data.activeSeries} jadwal berulang aktif. Periksa jadwal berulang sebelum menonaktifkan Studio.
          </p>}
          {blocked && schedules.status !== 'loading' && <Button variant="outline" onClick={recheck} disabled={busy}>Periksa Ulang Jadwal</Button>}
        </>}
        {failure && <p className="schedule-form-error" role="alert">{failure.error}</p>}
        {busy && <p role="status">Sedang memproses perubahan...</p>}
        <footer className="studio-record-actions">
          <Button ref={cancelRef} variant="outline" disabled={busy} onClick={onDismiss}>Batal</Button>
          <Button type="submit" variant={deleting ? 'destructive' : 'default'} disabled={blocked || failure?.uncertain} loading={busy} loadingText={deleting ? 'Menghapus...' : reactivating ? 'Mengaktifkan...' : 'Menonaktifkan...'}>
            Ya, {label}
          </Button>
        </footer>
      </form>
    </DialogContent>
  </Dialog>
}
