import { useEffect, useRef, useState } from 'react'
import { Info, MapPin, Music, Phone, User, UserRoundPlus } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import StudentFormInput from '@/components/admin/students/StudentFormInput'
import MultiSelectField from '@/components/common/MultiSelectField'
import { instrumentNames } from '@/data/musicCatalog'
import { useAdminData } from '@/hooks/useAdminData'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import '../students/addStudentDialog.css'

export default function AddTeacherDialog({ onSave, onOpenChange, returnFocusRef }) {
  const { studios } = useAdminData()
  const [form, setForm] = useState({ name: '', instruments: [], studios: [], phone: '' })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const formRef = useRef(null)
  const savingRef = useRef(false)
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
    const result = onSave(form)
    if (result.errors || result.error) {
      savingRef.current = false
      setErrors(result.errors || {})
      setSubmitError(result.error || '')
    }
  }
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog add-student-dialog" closeLabel="Tutup modal Tambah Pengajar"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}
      onInteractOutside={(event) => { if (event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><UserRoundPlus size={46} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Tambah Pengajar</DialogTitle><DialogDescription className="schedule-dialog-description">Masukan informasi pengajar baru</DialogDescription></div>
      </header>
      <form ref={formRef} onSubmit={submit} noValidate>
        <div className="schedule-dialog-fields">
          <StudentFormInput name="name" label="Nama Pengajar" icon={User} autoComplete="name" placeholder="Masukan nama lengkap pengajar" value={form.name} onChange={(event) => changeField('name', event.target.value)} error={errors.name} />
          <MultiSelectField name="instruments" label="Instrumen" placeholder="Pilih Instrumen" icon={Music} options={instrumentNames} value={form.instruments} onChange={changeField} error={errors.instruments} />
          <MultiSelectField name="studios" label="Studio/Lokasi" placeholder="Pilih Studio" icon={MapPin} options={studios.map((studio) => studio.name)} value={form.studios} onChange={changeField} error={errors.studios} />
          <StudentFormInput name="phone" label="No. HP Pengajar" icon={Phone} type="tel" autoComplete="tel" placeholder="Contoh: 0823 0000 8888" value={form.phone} onChange={(event) => changeField('phone', event.target.value)} error={errors.phone} />
        </div>
        <section className="schedule-detail-info student-add-info" aria-labelledby="teacher-add-info"><h3 id="teacher-add-info"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
          <ul><li>ID pengajar akan dibuat secara otomatis setelah data berhasil disimpan.</li><li>Nomor HP digunakan untuk keperluan konfirmasi dan pengingat jadwal les.</li></ul>
        </section>
        <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Data belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <footer className="schedule-dialog-footer student-add-footer"><DialogClose asChild><Button className="schedule-cancel">Batal</Button></DialogClose><Button type="submit" className="schedule-save">Simpan</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
