import { Eye, Info } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { weekdays } from '@/data/lessonSchedules'
import './addScheduleDialog.css'
import './detailScheduleDialog.css'

// Read-only: schedule dan slot selalu berasal dari state halaman induk.
export function ScheduleDetails({ schedule, slot }) {
  const isVisit = schedule.locationType === 'visit'
  const rows = [
    ['Nama Siswa', schedule.student], ['Instrumen', schedule.instrument],
    ['Pengajar', schedule.teacher], ['Hari', weekdays.find((day) => day.value === schedule.day)?.label || '-'],
    ['Jam', `${schedule.startTime}–${schedule.endTime}`], ['Studio/Lokasi', isVisit ? 'Visit' : schedule.studio],
    ...(isVisit ? [['Alamat Visit', schedule.visitAddress || '-'], ['Catatan Lokasi', schedule.locationNotes?.trim() || '-']]
      : [['Kapasitas', slot ? `${slot.used}/${slot.maximum}` : '-']]),
  ]
  const remaining = slot ? Math.max(0, slot.maximum - slot.used) : 0
  const information = isVisit ? 'Sesi les dilaksanakan di lokasi Visit dan tidak menggunakan kapasitas studio.'
    : slot ? `Kapasitas studio ${schedule.studio} adalah ${slot.maximum} siswa. Saat ini terisi ${slot.used} siswa (${remaining ? `tersisa ${remaining} slot` : 'penuh, tidak ada slot yang tersisa'}).`
      : 'Informasi kapasitas untuk slot jadwal ini belum tersedia.'
  return <>
    <dl className="schedule-detail-list">{rows.map(([label, value]) => <div className="schedule-detail-row" key={label}>
      <dt>{label}</dt><dd><span aria-hidden="true">:</span><span>{value}</span></dd>
    </div>)}</dl>
    <section className="schedule-detail-info" aria-labelledby="schedule-extra-title">
      <h3 id="schedule-extra-title"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
      <ul><li>{information}</li></ul>
    </section>
  </>
}

export default function DetailScheduleDialog({ schedule, slot, onOpenChange, onEdit, returnFocusRef, onAfterClose }) {
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog detail-schedule-dialog" closeLabel="Tutup modal Detail Jadwal"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus(); onAfterClose?.() }}>
      <header className="schedule-dialog-header schedule-detail-header">
        <span className="schedule-dialog-header-icon"><Eye size={48} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Detail Jadwal</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Informasi lengkap jadwal les siswa</DialogDescription></div>
      </header>
      <ScheduleDetails schedule={schedule} slot={slot} />
      <footer className="schedule-dialog-footer schedule-detail-footer">
        <DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose>
        <Button className="schedule-save" onClick={() => onEdit(schedule.id)}>Edit Jadwal</Button>
      </footer>
    </DialogContent>
  </Dialog>
}
