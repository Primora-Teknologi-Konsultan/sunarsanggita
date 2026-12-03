import { useEffect, useRef, useState } from 'react'
import { Info, Music, Phone, User } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import ScheduleFormField from '@/components/admin/schedules/ScheduleFormField'
import { instrumentOptions } from '@/data/lessonSchedules'
import StudentFormInput from './StudentFormInput'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import './addStudentDialog.css'

export default function AddStudentDialog({ onOpenChange, onSave, returnFocusRef }) {
  const [form, setForm] = useState({ name: '', instrument: '', parentPhone: '' })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const formRef = useRef(null)
  useEffect(() => {
    const key = Object.keys(errors)[0]
    if (key) formRef.current?.elements.namedItem(key)?.focus()
  }, [errors])
  function changeField(name, value) {
    setForm((previous) => ({ ...previous, [name]: value }))
    setErrors({})
    setSubmitError('')
  }
  function submit(event) {
    event.preventDefault()
    const result = onSave(form)
    if (result.errors) setErrors(result.errors)
    if (result.error) setSubmitError(result.error)
  }
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog add-student-dialog" closeLabel="Tutup modal Tambah Siswa"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}
      onInteractOutside={(event) => { if (event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><User size={46} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Tambah Siswa</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Masukan informasi siswa baru</DialogDescription></div>
      </header>
      <form ref={formRef} onSubmit={submit} noValidate>
        <div className="schedule-dialog-fields">
          <StudentFormInput name="name" label="Nama Siswa" icon={User} placeholder="Masukan nama lengkap siswa" autoComplete="name"
            value={form.name} onChange={(event) => changeField('name', event.target.value)} error={errors.name} />
          <ScheduleFormField name="instrument" label="Instrumen" icon={Music} placeholder="Pilih Instrumen" options={instrumentOptions}
            value={form.instrument} onChange={changeField} error={errors.instrument} />
          <StudentFormInput name="parentPhone" label="No. HP Orang Tua/Kontak" icon={Phone} type="tel" autoComplete="tel"
            placeholder="Contoh: 0823 0000 8888" value={form.parentPhone} onChange={(event) => changeField('parentPhone', event.target.value)} error={errors.parentPhone} />
        </div>
        <section className="schedule-detail-info student-add-info" aria-labelledby="student-add-info-title">
          <h3 id="student-add-info-title"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
          <ul><li>Nomor digunakan untuk keperluan konfirmasi dan pengingat jadwal les.</li></ul>
        </section>
        <p role="alert" className="schedule-form-error">{submitError || (Object.values(errors).some(Boolean) ? 'Data belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <footer className="schedule-dialog-footer student-add-footer">
          <DialogClose asChild><Button className="schedule-cancel">Batal</Button></DialogClose><Button type="submit" className="schedule-save">Simpan</Button>
        </footer>
      </form>
    </DialogContent>
  </Dialog>
}
