import { useEffect, useRef, useState } from 'react'
import { Calendar, Clock, MapPin, Music, User, Users } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { instrumentOptions, weekdays } from '@/data/lessonSchedules'
import { changeScheduleForm, emptyScheduleForm, scheduleStudioOptions, scheduleTimeOptions } from '@/data/scheduleForm'
import ScheduleFormField from './ScheduleFormField'
import './addScheduleDialog.css'

export default function AddScheduleDialog({ open, onOpenChange, returnFocusRef, options, onSave }) {
  const [form, setForm] = useState(emptyScheduleForm)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const formRef = useRef(null)
  const teachers = options.teachers.filter((teacher) => teacher.instruments.includes(form.instrument)).map((teacher) => ({ value: teacher.id, label: teacher.name }))
  useEffect(() => {
    const firstInvalidField = Object.keys(errors)[0]
    if (firstInvalidField) formRef.current?.elements.namedItem(firstInvalidField)?.focus()
  }, [errors])

  function updateField(key, value) {
    setForm((previous) => changeScheduleForm(previous, key, value, options))
    setErrors({})
    setSubmitError('')
  }

  function submit(event) {
    event.preventDefault()
    const result = onSave(form)
    setSubmitError(result.error || '')
    if (result.errors) {
      setErrors(result.errors)
    }
  }

  const field = (name, label, icon, placeholder, values, extra = {}) => <ScheduleFormField name={name} label={label} icon={icon} placeholder={placeholder} options={values}
    value={form[name]} onChange={updateField} error={errors[name]} {...extra} />

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog"
      onInteractOutside={(event) => {
        if (event.target.closest?.('[data-sonner-toaster]')) event.preventDefault()
      }}
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}>
      <header className="schedule-dialog-header">
        <span className="schedule-dialog-header-icon"><Calendar size={42} strokeWidth={1.3} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Tambah Jadwal Baru</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Masukan informasi sesi les musik.</DialogDescription></div>
      </header>
      <form ref={formRef} onSubmit={submit} noValidate className="schedule-dialog-form">
        <div className="schedule-dialog-fields">
          {field('student', 'Nama Siswa', User, 'Pilih Siswa', options.students)}
          <div className="schedule-form-columns">
            {field('instrument', 'Instrumen', Music, 'Pilih Instrumen', instrumentOptions, { readOnly: true })}
            {field('teacher', 'Pengajar', Users, 'Pilih Pengajar', teachers, { disabled: !form.instrument })}
          </div>
          {field('day', 'Hari', Calendar, 'Pilih Hari', weekdays)}
          {field('studio', 'Studio/Lokasi', MapPin, 'Pilih Studio', scheduleStudioOptions(form, options))}
          {form.studio === 'Visit' && <div className="schedule-visit-fields">
            <div className="schedule-form-field"><label htmlFor="new-schedule-visitAddress">Alamat Visit<span className="schedule-required" aria-hidden="true">*</span></label>
              <Input id="new-schedule-visitAddress" name="visitAddress" required value={form.visitAddress} onChange={(event) => updateField('visitAddress', event.target.value)}
                aria-invalid={Boolean(errors.visitAddress)} aria-describedby={errors.visitAddress ? 'visit-address-error' : undefined} />
              {errors.visitAddress && <p id="visit-address-error" className="schedule-form-error">{errors.visitAddress}</p>}
            </div>
            <div className="schedule-form-field"><label htmlFor="new-schedule-locationNotes">Catatan Lokasi <span className="schedule-optional">(Opsional)</span></label>
              <Input id="new-schedule-locationNotes" name="locationNotes" value={form.locationNotes} onChange={(event) => updateField('locationNotes', event.target.value)} />
            </div>
          </div>}
          <div className="schedule-form-columns">
            {field('startTime', 'Jam Mulai', Clock, 'Pilih Jam Mulai', scheduleTimeOptions)}
            {field('endTime', 'Jam Selesai', Clock, 'Pilih Jam Selesai', scheduleTimeOptions)}
          </div>
        </div>
        <p className="schedule-form-error" role="alert">{submitError || (Object.keys(errors).length ? 'Jadwal belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <footer className="schedule-dialog-footer"><DialogClose asChild><Button className="schedule-cancel">Batal</Button></DialogClose><Button type="submit" className="schedule-save">Simpan Jadwal</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
