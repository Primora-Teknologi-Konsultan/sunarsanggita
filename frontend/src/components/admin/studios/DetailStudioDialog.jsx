import { useRef, useState } from 'react'
import { Building2, Eye, GitBranch, MapPin, MapPinOff, Trash2, Users } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import StudioRequestState from './StudioRequestState'
import StudioActionDialog from './StudioActionDialog'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import '../teachers/detailTeacherDialog.css'
import './detailStudioDialog.css'

export function StudioDetails({ studio }) {
  return <div className="studio-detail-content">
    <section className="studio-detail-profile">
      <span className="studio-detail-profile-icon"><Building2 size={26} aria-hidden="true" /></span>
      <div className="studio-detail-profile-text">
        <h3>{studio.name}</h3>
        <span className="studio-detail-status" data-active={studio.isActive}>{studio.isActive ? 'Aktif' : 'Nonaktif'}</span>
      </div>
    </section>
    <dl className="studio-detail-metrics">
      <div className="studio-detail-metric">
        <dt><Users size={17} aria-hidden="true" />Kapasitas Maksimal</dt>
        <dd><strong className="studio-detail-capacity">{studio.maxCapacity}</strong><span>Siswa / Slot</span></dd>
      </div>
      <div className="studio-detail-metric">
        <dt><GitBranch size={17} aria-hidden="true" />Cabang</dt>
        <dd><strong>{studio.branchName || 'Tidak tersedia'}</strong></dd>
      </div>
    </dl>
    <section className="studio-detail-location">
      <MapPin size={20} aria-hidden="true" />
      <div>
        <h3>Lokasi Studio</h3>
        <p>{studio.location}</p>
      </div>
    </section>
  </div>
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
          <Button variant="destructive" className="studio-detail-delete" aria-haspopup="dialog" onClick={event => openAction('delete', event)}><Trash2 aria-hidden="true" />Hapus Permanen</Button>
          {studio.isActive && <Button key="deactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('deactivate', event)}><MapPinOff aria-hidden="true" />Nonaktifkan</Button>}
          {(!studio.isActive) && <Button key="reactivate" variant="outline" aria-haspopup="dialog" onClick={event => openAction('reactivate', event)}><MapPin aria-hidden="true" />Aktifkan Kembali</Button>}
        </>}
        <DialogClose asChild><Button ref={closeRef} variant="default">Tutup</Button></DialogClose>
      </footer>
      {action && <StudioActionDialog action={action} studio={studio} onDismiss={() => setAction(null)} onChanged={finish} triggerRef={actionTrigger} fallbackFocusRef={closeRef} />}
    </DialogContent>
  </Dialog>
}
