import { useRef, useState } from 'react'
import { Eye, GraduationCap, MapPin, Music, Phone, ShieldCheck, Trash2, UserMinus, UserPlus } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { RecordDetailMetric, RecordDetailProfile, RecordDetailSection } from '@/components/admin/RecordDetailCards'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { formatParentPhone } from '@/utils/students'
import { teacherReferenceText } from '@/utils/teachers'
import TeacherActionDialog from './TeacherActionDialog'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import './detailTeacherDialog.css'

export function TeacherDetails({ teacher }) {
  const locations = [...teacher.studios, ...(teacher.pendingStudioNames || []).map(name => `${name} (belum terdaftar)`)]
  return <div className="studio-detail-content">
    <RecordDetailProfile icon={GraduationCap} name={teacher.name} identifier={teacher.teacherCode || teacher.accountId}
      status={teacher.isActive ? 'Aktif' : 'Nonaktif'} active={teacher.isActive} />
    <dl className="studio-detail-metrics">
      <RecordDetailMetric icon={Music} label="Instrumen">
        <strong>{teacherReferenceText(teacher.instruments, teacher.pendingInstrumentNames)}</strong>
      </RecordDetailMetric>
      <RecordDetailMetric icon={ShieldCheck} label="Status Akun">
        <strong>{teacher.userIsActive ? 'Aktif' : 'Nonaktif'}</strong>
      </RecordDetailMetric>
    </dl>
    <RecordDetailSection icon={MapPin} title="Studio/Lokasi">
      {locations.length ? <ul className="record-detail-chips" role="list">
        {locations.map((name, index) => <li key={index}>{name}</li>)}
      </ul> : <p>Tidak tersedia</p>}
    </RecordDetailSection>
    <RecordDetailSection icon={Phone} title="Nomor WhatsApp"><p>{formatParentPhone(teacher.phone)}</p></RecordDetailSection>
  </div>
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
    <DialogContent className="add-schedule-dialog detail-teacher-dialog record-detail-modal" closeLabel="Tutup modal Detail Pengajar"
      onCloseAutoFocus={event => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Pengajar</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Informasi lengkap data pengajar</DialogDescription></div>
      </header>
      <StudioRequestState request={request} label="pengajar" />
      {teacher && <TeacherDetails teacher={teacher} />}
      <footer className="teacher-record-actions teacher-detail-footer record-detail-footer">
        {request.status === 'success' && teacher && <>
          <Button variant="destructive" className="record-detail-delete" aria-haspopup="dialog" onClick={event => openAction('delete', event)}><Trash2 aria-hidden="true" />Hapus Permanen</Button>
          {teacher.isActive && teacher.userIsActive && <Button key="deactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('deactivate', event)}><UserMinus aria-hidden="true" />Nonaktifkan</Button>}
          {(!teacher.isActive || !teacher.userIsActive) && <Button key="reactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('reactivate', event)}><UserPlus aria-hidden="true" />Aktifkan Kembali</Button>}
        </>}
        <DialogClose asChild><Button ref={closeRef} variant="default">Tutup</Button></DialogClose>
      </footer>
      {action && <TeacherActionDialog action={action} teacher={teacher} onDismiss={() => setAction(null)} onChanged={finish} triggerRef={actionTrigger} fallbackFocusRef={closeRef} />}
    </DialogContent>
  </Dialog>
}
