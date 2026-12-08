import { Eye } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import IdentityCard from '@/components/common/IdentityCard'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { formatParentPhone } from '@/utils/students'
import { teacherReferenceText } from '@/utils/teachers'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import './detailTeacherDialog.css'

export function TeacherDetails({ teacher }) {
  const rows = [
    ['Kode Pengajar', teacher.teacherCode], ['Nama Pengajar', teacher.name],
    ['Instrumen', teacherReferenceText(teacher.instruments, teacher.pendingInstrumentNames)],
    ['Studio/Lokasi', teacherReferenceText(teacher.studios, teacher.pendingStudioNames)],
    ['Nomor WhatsApp', formatParentPhone(teacher.phone)],
    ['Status Pengajar', teacher.isActive ? 'Aktif' : 'Tidak aktif'], ['Status Akun', teacher.userIsActive ? 'Aktif' : 'Tidak aktif'],
  ]
  return <>
    <IdentityCard name={teacher.name} identifier={teacher.accountId} />
    <dl className="schedule-detail-list teacher-detail-list">{rows.map(([label, value]) => <div className="schedule-detail-row" key={label}>
      <dt>{label}</dt><dd><span aria-hidden="true">:</span><span>{value}</span></dd>
    </div>)}</dl>
  </>
}

export default function DetailTeacherDialog({ teacher, request, onOpenChange, returnFocusRef }) {
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog detail-teacher-dialog" closeLabel="Tutup modal Detail Pengajar"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Pengajar</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Informasi lengkap data pengajar</DialogDescription></div>
      </header>
      {teacher ? <TeacherDetails teacher={teacher} /> : <StudioRequestState request={request} label="pengajar" />}
      <footer className="schedule-dialog-footer teacher-detail-footer"><DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose></footer>
    </DialogContent>
  </Dialog>
}
