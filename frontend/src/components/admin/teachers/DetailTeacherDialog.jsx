import { useRef, useState } from 'react'
import { Eye, Trash2, UserMinus, UserPlus } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import IdentityCard from '@/components/common/IdentityCard'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { formatParentPhone } from '@/utils/students'
import { teacherReferenceText } from '@/utils/teachers'
import TeacherActionDialog from './TeacherActionDialog'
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

export default function DetailTeacherDialog({ teacher, request, onOpenChange, onRecordChanged, returnFocusRef, fallbackFocusRef }) {
  const [action, setAction] = useState(null)
  const actionTrigger = useRef(null), closeRef = useRef(null)

  function openAction(type, event) {
    actionTrigger.current = event.currentTarget
    setAction(type)
  }

  function finish(updated) {
    onRecordChanged(teacher.id, updated)
    if (updated) {
      request.accept(updated)
      void request.load({ keepData: true })
      setAction(null)
    } else onOpenChange(false)
  }

  return <Dialog open onOpenChange={open => { if (!action) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog detail-teacher-dialog" closeLabel="Tutup modal Detail Pengajar"
      onCloseAutoFocus={event => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Pengajar</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Informasi lengkap data pengajar</DialogDescription></div>
      </header>
      <StudioRequestState request={request} label="pengajar" />
      {teacher && <TeacherDetails teacher={teacher} />}
      <footer className="teacher-record-actions teacher-detail-footer">
        {request.status === 'success' && teacher && <>
          <Button variant="destructive" aria-haspopup="dialog" onClick={event => openAction('delete', event)}><Trash2 aria-hidden="true" />Hapus Permanen</Button>
          {teacher.isActive && teacher.userIsActive && <Button key="deactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('deactivate', event)}><UserMinus aria-hidden="true" />Nonaktifkan</Button>}
          {(!teacher.isActive || !teacher.userIsActive) && <Button key="reactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('reactivate', event)}><UserPlus aria-hidden="true" />Aktifkan Kembali</Button>}
        </>}
        <DialogClose asChild><Button ref={closeRef} variant="outline">Tutup</Button></DialogClose>
      </footer>
      {action && <TeacherActionDialog action={action} teacher={teacher} onDismiss={() => setAction(null)} onChanged={finish} triggerRef={actionTrigger} fallbackFocusRef={closeRef} />}
    </DialogContent>
  </Dialog>
}
