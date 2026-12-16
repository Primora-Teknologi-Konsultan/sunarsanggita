import { useRef, useState } from 'react'
import { Eye, MapPin, Trash2, MapPinOff } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import IdentityCard from '@/components/common/IdentityCard'
import StudioRequestState from './StudioRequestState'
import StudioActionDialog from './StudioActionDialog'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import '../teachers/detailTeacherDialog.css'
import './detailStudioDialog.css'

export function StudioDetails({ studio }) {
  const rows = [['Nama Studio', studio.name], ['Lokasi', studio.location], ['Kapasitas Maksimal', `${studio.maxCapacity} Siswa / Slot`], ['Status Studio', studio.isActive ? 'Aktif' : 'Nonaktif']]
  return <>
    <IdentityCard name={studio.name} subtitle={studio.location} icon={MapPin} />
    <dl className="schedule-detail-list studio-detail-list">{rows.map(([label, value]) => <div className="schedule-detail-row" key={label}>
      <dt>{label}</dt><dd><span aria-hidden="true">:</span><span>{value}</span></dd>
    </div>)}</dl>
  </>
}

export default function DetailStudioDialog({ studio, request, onOpenChange, onRecordChanged, returnFocusRef, fallbackFocusRef }) {
  const [action, setAction] = useState(null)
  const actionTrigger = useRef(null), closeRef = useRef(null)

  function openAction(type, event) {
    actionTrigger.current = event.currentTarget
    setAction(type)
  }

  function finish(updated) {
    onRecordChanged(studio.id, updated)
    if (updated) {
      request.accept(updated)
      void request.load({ keepData: true })
      setAction(null)
    } else onOpenChange(false)
  }

  return <Dialog open onOpenChange={open => { if (!action) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog detail-studio-dialog" closeLabel="Tutup modal Detail Studio"
      onCloseAutoFocus={event => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Studio</DialogTitle><DialogDescription className="schedule-dialog-description">Informasi lengkap data studio</DialogDescription></div>
      </header>
      <StudioRequestState request={request} label="studio" />
      {studio && <StudioDetails studio={studio} />}
      <footer className="studio-record-actions studio-detail-footer">
        {request.status === 'success' && studio && <>
          <Button variant="destructive" aria-haspopup="dialog" onClick={event => openAction('delete', event)}><Trash2 aria-hidden="true" />Hapus Permanen</Button>
          {studio.isActive && <Button key="deactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('deactivate', event)}><MapPinOff aria-hidden="true" />Nonaktifkan</Button>}
          {(!studio.isActive) && <Button key="reactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('reactivate', event)}><MapPin aria-hidden="true" />Aktifkan Kembali</Button>}
        </>}
        <DialogClose asChild><Button ref={closeRef} variant="outline">Tutup</Button></DialogClose>
      </footer>
      {action && <StudioActionDialog action={action} studio={studio} onDismiss={() => setAction(null)} onChanged={finish} triggerRef={actionTrigger} fallbackFocusRef={closeRef} />}
    </DialogContent>
  </Dialog>
}
