import { useEffect, useRef, useState } from 'react'
import { Music, Pencil, Phone, User } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import ScheduleFormField from '@/components/admin/schedules/ScheduleFormField'
import { instrumentOptions } from '@/data/lessonSchedules'
import { studentInstrumentMismatch, studentToEditForm } from '@/utils/editStudent'
import StudentFormInput from './StudentFormInput'
import '../schedules/addScheduleDialog.css'
import './addStudentDialog.css'
import './editStudentDialog.css'

export default function EditStudentDialog({ student, schedules, onSave, onOpenChange, returnFocusRef, fallbackFocusRef }) {
  const [form, setForm] = useState(() => studentToEditForm(student))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const formRef = useRef(null)
  const warningCount = studentInstrumentMismatch(student, form.instrument, schedules)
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
    const result = onSave(student.id, form)
    if (result.errors) setErrors(result.errors)
    if (result.error) setSubmitError(result.error)
  }
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog edit-student-dialog" closeLabel="Tutup modal Edit Siswa"
      onCloseAutoFocus={(event) => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}
      onInteractOutside={(event) => { if (event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><Pencil size={44} strokeWidth={1.4} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Edit Siswa</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Ubah informasi data siswa</DialogDescription></div>
      </header>
      <form ref={formRef} onSubmit={submit} noValidate>
        <div className="schedule-dialog-fields">
          <StudentFormInput name="name" label="Nama Siswa" icon={User} autoComplete="name" placeholder="Masukan nama lengkap siswa"
            value={form.name} onChange={(event) => changeField('name', event.target.value)} error={errors.name} />
          <ScheduleFormField name="instrument" label="Instrumen" icon={Music} placeholder="Pilih Instrumen" options={instrumentOptions}
            value={form.instrument} onChange={changeField} error={errors.instrument} />
          <StudentFormInput name="parentPhone" label="No. HP Orang Tua/Kontak" icon={Phone} type="tel" autoComplete="tel" placeholder="Contoh: 0823 0000 8888"
            value={form.parentPhone} onChange={(event) => changeField('parentPhone', event.target.value)} error={errors.parentPhone} />
        </div>
        <p className="student-edit-warning" role="status">{warningCount > 0 && `${warningCount} jadwal terkait menggunakan instrumen berbeda dari pilihan baru. Instrumen dan pengajar pada jadwal tersebut tidak diubah; periksa jadwal terkait setelah menyimpan.`}</p>
        <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Perubahan belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <footer className="schedule-dialog-footer student-edit-footer"><DialogClose asChild><Button className="schedule-cancel">Batal</Button></DialogClose><Button type="submit" className="schedule-save">Simpan Perubahan</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
