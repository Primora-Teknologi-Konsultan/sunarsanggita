import { useRef } from 'react'
import { Pencil } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import StudentEditorForm from './StudentEditorForm'
import '../schedules/addScheduleDialog.css'
import './addStudentDialog.css'
import './editStudentDialog.css'
import './studentApi.css'

export default function EditStudentDialog({ student, request, onOpenChange, returnFocusRef, fallbackFocusRef, ...props }) {
  const savingRef = useRef(false)
  return <Dialog open onOpenChange={(open) => { if (!savingRef.current) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog edit-student-dialog" closeLabel="Tutup modal Edit Siswa"
      onCloseAutoFocus={(event) => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}
      onInteractOutside={(event) => { if (savingRef.current || event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Pencil size={44} strokeWidth={1.4} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Edit Siswa</DialogTitle><DialogDescription className="schedule-dialog-description">Ubah informasi data siswa</DialogDescription></div>
      </header>
      {student ? <StudentEditorForm {...props} onSave={(form, onGuardianCreated) => props.onSave(student, form, onGuardianCreated)} student={student} savingRef={savingRef} /> : <><StudioRequestState request={request} label="siswa" /><footer className="schedule-dialog-footer"><DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose></footer></>}
    </DialogContent>
  </Dialog>
}
