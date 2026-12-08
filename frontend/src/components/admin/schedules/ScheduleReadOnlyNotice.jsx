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
        <div><DialogTitle className="schedule-dialog-title">{editing ? 'Edit Jadwal' : 'Tambah Jadwal Baru'}</DialogTitle><DialogDescription className="schedule-dialog-description">Penyimpanan Edit Jadwal belum terintegrasi.</DialogDescription></div>
      </header>
      <p className="schedule-api-notice">Daftar, Detail, dan Tambah satu sesi telah terhubung ke API. Perubahan jadwal belum tersedia. Tidak ada data yang diubah melalui dialog ini.</p>
      <footer className="schedule-dialog-footer"><DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose></footer>
    </DialogContent>
  </Dialog>
}
