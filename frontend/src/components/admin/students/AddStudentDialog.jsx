import { useRef } from 'react'
import { User } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import StudentEditorForm from './StudentEditorForm'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import './addStudentDialog.css'
import './studentApi.css'

export default function AddStudentDialog({ onOpenChange, returnFocusRef, ...props }) {
  const savingRef = useRef(false)
  return <Dialog open onOpenChange={(open) => { if (!savingRef.current) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog add-student-dialog" closeLabel="Tutup modal Tambah Siswa"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}
      onInteractOutside={(event) => { if (savingRef.current || event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><User size={46} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Tambah Siswa</DialogTitle><DialogDescription className="schedule-dialog-description">Masukkan informasi siswa baru</DialogDescription></div>
      </header>
      <StudentEditorForm {...props} savingRef={savingRef} />
    </DialogContent>
  </Dialog>
}
