import { Eye, MapPin } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import IdentityCard from '@/components/common/IdentityCard'
import StudioRequestState from './StudioRequestState'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import '../teachers/detailTeacherDialog.css'
import './detailStudioDialog.css'

export function StudioDetails({ studio }) {
  const rows = [['Nama Studio', studio.name], ['Lokasi', studio.location], ['Kapasitas Maksimal', `${studio.maxCapacity} Siswa / Slot`]]
  return <>
    <IdentityCard name={studio.name} subtitle={studio.location} icon={MapPin} />
    <dl className="schedule-detail-list studio-detail-list">{rows.map(([label, value]) => <div className="schedule-detail-row" key={label}>
      <dt>{label}</dt><dd><span aria-hidden="true">:</span><span>{value}</span></dd>
    </div>)}</dl>
  </>
}

export default function DetailStudioDialog({ studio, request, onOpenChange, returnFocusRef }) {
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog detail-studio-dialog" closeLabel="Tutup modal Detail Studio"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Studio</DialogTitle><DialogDescription className="schedule-dialog-description">Informasi lengkap data studio</DialogDescription></div>
      </header>
      {studio ? <StudioDetails studio={studio} /> : <StudioRequestState request={request} label="studio" />}
      <footer className="schedule-dialog-footer studio-detail-footer"><DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose></footer>
    </DialogContent>
  </Dialog>
}
