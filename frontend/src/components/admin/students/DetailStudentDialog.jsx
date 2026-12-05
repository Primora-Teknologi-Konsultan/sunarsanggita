import { Eye } from 'lucide-react'
import IdentityCard from '@/components/common/IdentityCard'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { formatParentPhone } from '@/utils/students'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import './detailStudentDialog.css'

export function StudentDetails({ student }) {
  const rows = [['Nama Siswa', student.name], ['Instrumen', student.instrument], ['No. HP Orang Tua', formatParentPhone(student.parentPhone)]]
  return <>
    <IdentityCard name={student.name} />
    <dl className="schedule-detail-list student-detail-list">{rows.map(([label, value]) => <div key={label} className="schedule-detail-row">
      <dt>{label}</dt><dd><span aria-hidden="true">:</span><span>{value}</span></dd>
    </div>)}</dl>
  </>
}

export default function DetailStudentDialog({ student, onOpenChange, returnFocusRef }) {
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog detail-student-dialog" closeLabel="Tutup modal Detail Siswa"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Siswa</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Informasi lengkap data siswa</DialogDescription></div>
      </header>
      <StudentDetails student={student} />
      <footer className="schedule-dialog-footer student-detail-footer"><DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose></footer>
    </DialogContent>
  </Dialog>
}
