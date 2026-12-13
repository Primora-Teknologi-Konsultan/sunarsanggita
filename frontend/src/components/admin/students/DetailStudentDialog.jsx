import { useRef, useState } from 'react'
import { Eye, Trash2, UserMinus, UserPlus } from 'lucide-react'
import IdentityCard from '@/components/common/IdentityCard'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { studentStatusLabel } from '@/services/students'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import StudentStatusHistory from './StudentStatusHistory'
import StudentActionDialog from './StudentActionDialog'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import './detailStudentDialog.css'
import './studentApi.css'

export function StudentDetails({ student }) {
  const extra = student.instruments.filter((row) => row.id !== student.primaryInstrumentId)
  const rows = [['Nama Siswa', student.name], ['Instrumen Utama', student.instrument], ...(extra.length ? [['Instrumen Tambahan', extra.map((row) => row.name).join(', ')]] : []),
    ['WhatsApp Siswa', student.whatsapp || 'Tidak tersedia'], ['Nama Wali', student.guardian?.name || 'Tidak menggunakan wali'], ['WhatsApp Wali', student.guardian?.whatsapp || 'Tidak tersedia'], ['Status Siswa', studentStatusLabel(student.status)]]
  return <>
    <IdentityCard name={student.name} />
    <dl className="schedule-detail-list student-detail-list">{rows.map(([label, value]) => <div key={label} className="schedule-detail-row">
      <dt>{label}</dt><dd><span aria-hidden="true">:</span><span>{value}</span></dd>
    </div>)}</dl>
  </>
}

export default function DetailStudentDialog({ student, request, onOpenChange, onRecordChanged, returnFocusRef, fallbackFocusRef }) {
  const [action, setAction] = useState(null)
  const [historyVersion, setHistoryVersion] = useState(0)
  const actionTrigger = useRef(null), closeRef = useRef(null)

  function openAction(type, event) {
    actionTrigger.current = event.currentTarget
    setAction(type)
  }

  function finish(updated) {
    onRecordChanged(student.id, updated)
    if (updated) {
      request.accept(updated)
      void request.load({ keepData: true })
      setHistoryVersion(version => version + 1)
      setAction(null)
    } else onOpenChange(false)
  }

  return <Dialog open onOpenChange={open => { if (!action) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog detail-student-dialog" closeLabel="Tutup modal Detail Siswa"
      onCloseAutoFocus={event => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Siswa</DialogTitle><DialogDescription className="schedule-dialog-description">Informasi lengkap data siswa</DialogDescription></div>
      </header>
      <StudioRequestState request={request} label="siswa" />
      {student && <><StudentDetails student={student} /><StudentStatusHistory key={historyVersion} studentId={student.id} /></>}
      <footer className="student-detail-footer student-record-actions">
        {request.status === 'success' && student && <>
          <Button variant="destructive" aria-haspopup="dialog" onClick={event => openAction('delete', event)}><Trash2 aria-hidden="true" />Hapus Permanen</Button>
          {student.status === 'AKTIF' && <Button key="deactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('deactivate', event)}><UserMinus aria-hidden="true" />Nonaktifkan</Button>}
          {(student.status === 'NONAKTIF') && <Button key="reactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('reactivate', event)}><UserPlus aria-hidden="true" />Aktifkan Kembali</Button>}
        </>}
        <DialogClose asChild><Button ref={closeRef} variant="outline">Tutup</Button></DialogClose>
      </footer>
      {action && <StudentActionDialog action={action} student={student} onDismiss={() => setAction(null)} onChanged={finish} triggerRef={actionTrigger} fallbackFocusRef={closeRef} />}
    </DialogContent>
  </Dialog>
}
