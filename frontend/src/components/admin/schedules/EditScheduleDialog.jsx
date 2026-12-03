import { useEffect, useRef, useState } from 'react'
import { Clock, Info, Pencil } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { instrumentOptions, weekdays } from '@/data/lessonSchedules'
import { changeScheduleForm, scheduleMasterErrors, scheduleStudioOptions, scheduleTimeOptions } from '@/data/scheduleForm'
import { scheduleToEditForm } from '@/utils/editLessonSchedule'
import ScheduleFormField from './ScheduleFormField'
import './addScheduleDialog.css'
import './detailScheduleDialog.css'
import './editScheduleDialog.css'

export default function EditScheduleDialog({ schedule, options, onSave, onOpenChange, returnFocusRef, fallbackFocusRef }) {
  const [form, setForm] = useState(() => scheduleToEditForm(schedule))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const formRef = useRef(null)
  useEffect(() => {
    const key = Object.keys(errors)[0]
    if (key) formRef.current?.elements.namedItem(key)?.focus()
  }, [errors])
  function updateField(key, value) {
    setForm((previous) => changeScheduleForm(previous, key, value, options))
    setErrors({})
    setSubmitError('')
  }
  function submit(event) {
    event.preventDefault()
    const result = onSave(schedule.id, form)
    setErrors(result.errors || {})
    setSubmitError(result.error || '')
  }
  const masterErrors = scheduleMasterErrors(form, options)
  const studentInstrument = options.students.find((student) => student.value === form.student)?.instrument || form.instrument
  const teachers = options.teachers.filter((teacher) => teacher.instruments.includes(studentInstrument)).map((teacher) => ({ value: teacher.id, label: teacher.name }))
  if (form.teacher && !teachers.some((teacher) => teacher.value === form.teacher)) teachers.unshift({ value: form.teacher, label: options.teachers.find((teacher) => teacher.id === form.teacher)?.name || schedule.teacher, disabled: true })
  const studios = scheduleStudioOptions({ ...form, instrument: studentInstrument }, options)
  if (form.studio && !studios.includes(form.studio)) studios.unshift({ value: form.studio, label: form.studio, disabled: true })
  const field = (name, label, values, placeholder, icon) => <ScheduleFormField name={name} label={label} options={values}
    placeholder={placeholder} icon={icon} value={form[name]} onChange={updateField} error={errors[name] || masterErrors[name]} readOnly={name === 'instrument'} />
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog edit-schedule-dialog" closeLabel="Tutup modal Edit Jadwal"
      onInteractOutside={(event) => { if (event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}
      onCloseAutoFocus={(event) => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}>
      <header className="schedule-dialog-header schedule-edit-header">
        <span className="schedule-dialog-header-icon"><Pencil size={44} strokeWidth={1.4} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Edit Jadwal</DialogTitle><DialogDescription className="schedule-dialog-description">Ubah atau pindah jadwal les siswa</DialogDescription></div>
      </header>
      <form ref={formRef} noValidate onSubmit={submit}>
        {Object.keys(masterErrors).length > 0 && <p className="schedule-form-error" role="status">Jadwal lama tidak sesuai dengan data master terbaru. Sesuaikan pilihan sebelum menyimpan.{masterErrors.instrument && <> <Button className="underline" onClick={() => updateField('student', form.student)}>Gunakan instrumen siswa terbaru</Button></>}</p>}
        <div className="schedule-edit-rows">
          {field('student', 'Nama Siswa', options.students, 'Pilih Siswa')}
          {field('instrument', 'Instrumen', instrumentOptions, 'Pilih Instrumen')}
          {field('teacher', 'Pengajar', teachers, 'Pilih Pengajar')}
          {field('day', 'Hari', weekdays, 'Pilih Hari')}
          {field('studio', 'Studio/Lokasi', studios, 'Pilih Studio')}
        </div>
        {form.studio === 'Visit' && <div className="schedule-visit-fields schedule-edit-visit">
          <div className="schedule-form-field"><label htmlFor="edit-visit-address">Alamat Visit<span className="schedule-required" aria-hidden="true">*</span></label>
            <Input id="edit-visit-address" name="visitAddress" required value={form.visitAddress} onChange={(event) => updateField('visitAddress', event.target.value)} aria-invalid={Boolean(errors.visitAddress)} aria-describedby={errors.visitAddress ? 'edit-address-error' : undefined} />
            {errors.visitAddress && <p className="schedule-form-error" id="edit-address-error">{errors.visitAddress}</p>}
          </div>
          <div className="schedule-form-field"><label htmlFor="edit-location-notes">Catatan Lokasi <span className="schedule-optional">(Opsional)</span></label>
            <Input id="edit-location-notes" name="locationNotes" value={form.locationNotes} onChange={(event) => updateField('locationNotes', event.target.value)} />
          </div>
        </div>}
        <div className="schedule-form-columns schedule-edit-times">
          {field('startTime', 'Jam Mulai', scheduleTimeOptions, 'Pilih Jam Mulai', Clock)}
          {field('endTime', 'Jam Selesai', scheduleTimeOptions, 'Pilih Jam Selesai', Clock)}
        </div>
        <section className="schedule-detail-info schedule-edit-info" aria-labelledby="edit-extra-title">
          <h3 id="edit-extra-title"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
          <ul><li>Perubahan jadwal akan divalidasi terhadap kapasitas studio dan potensi bentrok jadwal pengajar.</li></ul>
        </section>
        <p className="schedule-form-error" role="alert">{submitError || (Object.keys(errors).length ? 'Perubahan belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <footer className="schedule-dialog-footer schedule-edit-footer"><DialogClose asChild><Button className="schedule-cancel">Batal</Button></DialogClose><Button type="submit" className="schedule-save">Simpan Perubahan</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
