import { useEffect, useRef, useState } from 'react'
import { IdCard, MapPin, Music, Pencil, Phone, User } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import StudentFormInput from '@/components/admin/students/StudentFormInput'
import MultiSelectField from '@/components/common/MultiSelectField'
import { useAdminData } from '@/hooks/useAdminData'
import { teacherEditCatalogs, teacherScheduleConflicts, teacherToEditForm } from '@/utils/editTeacher'
import '../schedules/addScheduleDialog.css'
import '../students/addStudentDialog.css'
import '../students/editStudentDialog.css'
import './editTeacherDialog.css'

export default function EditTeacherDialog({ teacher, schedules, onSave, onOpenChange, returnFocusRef, fallbackFocusRef }) {
  const { studios } = useAdminData()
  const [form, setForm] = useState(() => teacherToEditForm(teacher))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const formRef = useRef(null)
  const savingRef = useRef(false)
  const catalogs = teacherEditCatalogs(teacher, studios)
  const conflicts = teacherScheduleConflicts(teacher, form, schedules)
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
    if (savingRef.current) return
    savingRef.current = true
    const result = onSave(teacher.id, form)
    if (result.errors || result.error) {
      savingRef.current = false
      setErrors(result.errors || {})
      setSubmitError(result.error || '')
    }
  }
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog edit-teacher-dialog" closeLabel="Tutup modal Edit Pengajar"
      onCloseAutoFocus={(event) => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}
      onInteractOutside={(event) => { if (event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Pencil size={44} strokeWidth={1.4} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Edit Pengajar</DialogTitle><DialogDescription className="schedule-dialog-description">Ubah informasi data pengajar</DialogDescription></div>
      </header>
      <form ref={formRef} onSubmit={submit} noValidate>
        <div className="schedule-dialog-fields">
          <div className="schedule-form-field"><label htmlFor="edit-teacher-account">ID Pengajar</label>
            <div className="student-form-input"><span className="schedule-form-icon"><IdCard size={20} aria-hidden="true" /></span>
              <Input id="edit-teacher-account" readOnly value={teacher.accountId} aria-describedby="edit-teacher-id-help" />
            </div><p className="teacher-id-help" id="edit-teacher-id-help">ID pengajar tidak dapat diubah.</p>
          </div>
          <StudentFormInput name="name" label="Nama Pengajar" icon={User} value={form.name} autoComplete="name" onChange={(event) => changeField('name', event.target.value)} error={errors.name} />
          <MultiSelectField name="instruments" label="Instrumen" placeholder="Pilih Instrumen" icon={Music} options={catalogs.instruments} value={form.instruments} onChange={changeField} error={errors.instruments} />
          <MultiSelectField name="studios" label="Studio/Lokasi" placeholder="Pilih Studio" icon={MapPin} options={catalogs.studios} value={form.studios} onChange={changeField} error={errors.studios} />
          <StudentFormInput name="phone" label="No. HP Pengajar" icon={Phone} type="tel" autoComplete="tel" placeholder="Contoh: 0823 0000 8888" value={form.phone} onChange={(event) => changeField('phone', event.target.value)} error={errors.phone} />
        </div>
        <p role="status" className="teacher-edit-conflict">{conflicts.instruments + conflicts.studios > 0 && 'Pilihan baru menghapus keahlian atau penempatan yang masih digunakan oleh jadwal terkait. Sesuaikan jadwal tersebut sebelum menyimpan perubahan ini.'}</p>
        <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Perubahan belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <footer className="schedule-dialog-footer teacher-edit-footer"><DialogClose asChild><Button className="schedule-cancel">Batal</Button></DialogClose><Button type="submit" className="schedule-save">Simpan Perubahan</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
