import { useRef, useState } from 'react'
import { Trash2, UserMinus, UserPlus } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { deactivateStudent, deleteStudent, reactivateStudent, studentActionError } from '@/services/students'

export default function StudentActionDialog({ action, student, onDismiss, onChanged, triggerRef, fallbackFocusRef }) {
  const deleting = action === 'delete'
  const reactivating = action === 'reactivate'
  const label = deleting ? 'Hapus Permanen' : reactivating ? 'Aktifkan Kembali' : 'Nonaktifkan'
  const Icon = deleting ? Trash2 : reactivating ? UserPlus : UserMinus
  const [reason, setReason] = useState('')
  const [failure, setFailure] = useState(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false), cancelRef = useRef(null)

  async function submit(event) {
    event.preventDefault()
    if (pending.current || failure?.uncertain) return
    pending.current = true
    setBusy(true)
    setFailure(null)
    try {
      if (deleting) {
        await deleteStudent(student.id)
        onChanged(null)
      } else if (reactivating) {
        onChanged(await reactivateStudent(student.id))
      } else {
        const updated = await deactivateStudent(student.id, reason)
        onChanged(updated)
      }
    } catch (error) {
      setFailure(studentActionError(error, action))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <Dialog open onOpenChange={open => { if (!open && !pending.current) onDismiss() }}>
    <DialogContent className="add-schedule-dialog student-action-dialog" closeLabel="Tutup konfirmasi tindakan siswa"
      onOpenAutoFocus={event => { event.preventDefault(); cancelRef.current?.focus() }}
      onCloseAutoFocus={event => {
        event.preventDefault()
        const trigger = triggerRef.current
        const target = trigger?.isConnected ? trigger : fallbackFocusRef.current
        target?.focus()
      }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Icon size={40} aria-hidden="true" /></span>
        <div>
          <DialogTitle className="schedule-dialog-title">{label} Siswa?</DialogTitle>
          <DialogDescription className="schedule-dialog-description">
            {deleting ? <>Data <strong>{student.name}</strong> akan dihapus permanen jika tidak memiliki riwayat atau relasi yang melindunginya.</>
              : reactivating ? <><strong>{student.name}</strong> dapat didaftarkan lagi ke jadwal baru. Jadwal dan pendaftaran yang dibatalkan tetap dibatalkan.</>
              : <><strong>{student.name}</strong> tidak dapat didaftarkan ke jadwal baru. Jadwal dan riwayat yang sudah ada tetap tersimpan.</>}
          </DialogDescription>
        </div>
      </header>
      <form onSubmit={submit} aria-busy={busy}>
        {action === 'deactivate' && <div className="schedule-form-field">
          <label htmlFor="student-inactive-reason">Alasan (opsional)</label>
          <textarea id="student-inactive-reason" rows={3} maxLength={2000} value={reason} disabled={busy}
            onChange={event => setReason(event.target.value)} placeholder="Tulis alasan penonaktifan" />
        </div>}
        {failure && <p className="schedule-form-error" role="alert">{failure.error}</p>}
        {busy && <p role="status">Sedang memproses perubahan...</p>}
        <footer className="student-record-actions">
          <Button ref={cancelRef} variant="outline" disabled={busy} onClick={onDismiss}>Batal</Button>
          <Button type="submit" variant={deleting ? 'destructive' : 'default'} disabled={failure?.uncertain} loading={busy} loadingText={deleting ? 'Menghapus...' : reactivating ? 'Mengaktifkan...' : 'Menonaktifkan...'}>
            Ya, {label}
          </Button>
        </footer>
      </form>
    </DialogContent>
  </Dialog>
}
