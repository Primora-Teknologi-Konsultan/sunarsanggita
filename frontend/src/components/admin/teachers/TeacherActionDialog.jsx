import { useCallback, useRef, useState } from 'react'
import { Trash2, UserMinus, UserPlus } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useApiResource } from '@/hooks/useApiResource'
import { deactivateTeacher, deleteTeacher, reactivateTeacher, getTeacherBlockingSchedules, teacherActionError, teacherScheduleCheckError } from '@/services/teacherActions'

export default function TeacherActionDialog({ action, teacher, onDismiss, onChanged, triggerRef, fallbackFocusRef }) {
  const deleting = action === 'delete'
  const reactivating = action === 'reactivate'
  const deactivating = action === 'deactivate'
  const label = deleting ? 'Hapus Permanen' : reactivating ? 'Aktifkan Kembali' : 'Nonaktifkan'
  const Icon = deleting ? Trash2 : reactivating ? UserPlus : UserMinus
  const [failure, setFailure] = useState(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false), cancelRef = useRef(null)
  const checkSchedules = useCallback(options => !deactivating ? [] : getTeacherBlockingSchedules(teacher.id, options), [deactivating, teacher.id])
  const schedules = useApiResource(checkSchedules, teacherScheduleCheckError)
  const blocked = deactivating && (schedules.status !== 'success' || schedules.data.length > 0 || failure?.checkFailed)

  async function submit(event) {
    event.preventDefault()
    if (pending.current || blocked || failure?.uncertain) return
    pending.current = true
    setBusy(true)
    setFailure(null)
    try {
      if (deleting) {
        await deleteTeacher(teacher.id)
        onChanged(null)
      } else if (reactivating) {
        onChanged(await reactivateTeacher(teacher.id))
      } else {
        const result = await deactivateTeacher(teacher.id)
        if (result.teacher) onChanged(result.teacher)
        else if (result.blocking) schedules.accept(result.blocking)
        else setFailure(result)
      }
    } catch (error) {
      setFailure(teacherActionError(error, action))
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
    <DialogContent className="add-schedule-dialog teacher-action-dialog" closeLabel="Tutup konfirmasi tindakan pengajar"
      onOpenAutoFocus={event => { event.preventDefault(); cancelRef.current?.focus() }}
      onCloseAutoFocus={event => {
        event.preventDefault()
        const trigger = triggerRef.current
        const target = trigger?.isConnected ? trigger : fallbackFocusRef.current
        target?.focus()
      }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Icon size={40} aria-hidden="true" /></span>
        <div>
          <DialogTitle className="schedule-dialog-title">{label} Pengajar?</DialogTitle>
          <DialogDescription className="schedule-dialog-description">
            {deleting ? <>Data dan akun login <strong>{teacher.name}</strong> akan dihapus permanen jika tidak ada riwayat atau relasi yang melindunginya.</>
              : reactivating ? <><strong>{teacher.name}</strong> dapat masuk kembali dengan kode dan PIN yang sama. Jadwal dan pendaftaran yang dibatalkan tetap dibatalkan.</>
              : <><strong>{teacher.name}</strong> tidak dapat masuk lagi dan sesi loginnya tidak dapat mengakses data. Jadwal lama dan riwayat tetap tersimpan.</>}
          </DialogDescription>
        </div>
      </header>
      <form onSubmit={submit} aria-busy={busy || deactivating && schedules.status === 'loading'}>
        {deactivating && <>
          {schedules.status === 'loading' && <p role="status">Memeriksa jadwal Pengajar...</p>}
          {schedules.status === 'error' && <p className="schedule-form-error" role="alert">{schedules.error}</p>}
          {schedules.status === 'success' && schedules.data.length > 0 && <p className="schedule-form-error" role="status">
            Masih ada {schedules.data.length} jadwal aktif yang belum selesai. Selesaikan penyesuaian jadwal terlebih dahulu.
          </p>}
          {blocked && schedules.status !== 'loading' && <Button variant="outline" onClick={recheck} disabled={busy}>Periksa Ulang Jadwal</Button>}
        </>}
        {failure && <p className="schedule-form-error" role="alert">{failure.error}</p>}
        {busy && <p role="status">Sedang memproses perubahan...</p>}
        <footer className="teacher-record-actions">
          <Button ref={cancelRef} variant="outline" disabled={busy} onClick={onDismiss}>Batal</Button>
          <Button type="submit" variant={deleting ? 'destructive' : 'default'} disabled={blocked || failure?.uncertain} loading={busy} loadingText={deleting ? 'Menghapus...' : reactivating ? 'Mengaktifkan...' : 'Menonaktifkan...'}>
            Ya, {label}
          </Button>
        </footer>
      </form>
    </DialogContent>
  </Dialog>
}
