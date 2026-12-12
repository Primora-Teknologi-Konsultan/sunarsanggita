import { Calendar, Pencil } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import './addScheduleDialog.css'

export default function ScheduleReadOnlyNotice({ type, returnFocusRef, fallbackFocusRef, onOpenChange }) {
  const editing = type === 'edit', Icon = editing ? Pencil : Calendar
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog" closeLabel={`Tutup informasi ${editing ? 'Edit' : 'Tambah'} Jadwal`}
      onCloseAutoFocus={(event) => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Icon size={42} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">{editing ? 'Edit Jadwal' : 'Tambah Jadwal Baru'}</DialogTitle><DialogDescription className="schedule-dialog-description">Fitur edit jadwal belum tersedia.</DialogDescription></div>
      </header>
      <p className="schedule-api-notice">Anda masih bisa melihat Detail Jadwal. Jadwal Anda tidak diubah.</p>
      <footer className="schedule-dialog-footer"><DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose></footer>
    </DialogContent>
  </Dialog>
}
