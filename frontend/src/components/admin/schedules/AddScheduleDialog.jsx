import { useEffect, useRef, useState } from 'react'
import { Calendar, Clock, MapPin, Music, User, Users } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useApiResource } from '@/hooks/useApiResource'
import { createRecurringSchedule, inspectRecurringSchedule, recurringDates } from '@/services/recurringSchedules'
import { useCreationCapacity } from '@/hooks/useCreationCapacity'
import { getStudents, studentApiError } from '@/services/students'
import { availableScheduleStudios, availableScheduleTeachers, changeScheduleCreationForm, createSingleSchedule, creationTimeOptions, eligibleScheduleStudent, emptyApiScheduleForm, inspectUncertainSchedule, primaryScheduleInstrument, reconcileScheduleCreationForm, scheduleCreationRules, scheduleCreationTimes } from '@/services/scheduleCreation'
import { scheduleApiError } from '@/services/schedules'
import { formatScheduleDate, validScheduleDate } from '@/utils/scheduleDates'
import { allowedCreationCapacity, capacityChoiceOptions, scheduleFormMessage } from '@/utils/creationCapacity'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import ScheduleCreationCapacity from './ScheduleCreationCapacity'
import ScheduleFormField from './ScheduleFormField'
import ScheduleDateField from './ScheduleDateField'
import './addScheduleDialog.css'
import '@/pages/admin/scheduleCreation.css'

export default function AddScheduleDialog({ onOpenChange, returnFocusRef, reader, teachers, studios, instruments, onCreated, onFound }) {
  const students = useApiResource(getStudents, studentApiError)
  const [storedForm, setForm] = useState(() => ({ ...emptyApiScheduleForm(), scheduleType: 'single', untilDate: '' }))
  const [errors, setErrors] = useState({}), [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false), [checking, setChecking] = useState(false)
  const [uncertain, setUncertain] = useState(null), [inspection, setInspection] = useState(null)
  const formRef = useRef(null), submissionRef = useRef(false), focusedRef = useRef(false)
  const catalogs = { students: students.data || [], teachers: teachers.data || [], studios: studios.data || [], instruments: instruments.data || [] }
  const ready = [students, teachers, studios, instruments].every((request) => request.status === 'success')
  const reconciled = ready ? reconcileScheduleCreationForm(storedForm, catalogs) : storedForm
  const student = catalogs.students.find((row) => row.id === reconciled.studentId)
  const instrument = primaryScheduleInstrument(student, catalogs.instruments)
  const teacherOptions = availableScheduleTeachers(student, catalogs)
  const studioOptions = availableScheduleStudios(reconciled.teacherId, catalogs)
  const studio = studioOptions.find((row) => row.id === reconciled.studioId)
  const preview = useCreationCapacity(reconciled, studio, reader)
  const visit = reconciled.locationType === 'VISIT'
  const capacityReady = visit || preview.status === 'success'
  const capacityLimit = visit ? scheduleCreationRules.maxStoredCapacity : preview.data?.summary.remaining || 0
  // A new preview object invalidates the previous selection even for the same date.
  // This prevents a stale choice from returning after a failed retry or changed scope.
  const selectionContext = visit ? 'VISIT' : preview.data
  const selectionCurrent = capacityReady && storedForm.capacityContext === selectionContext
  const capacityValid = selectionCurrent && allowedCreationCapacity(storedForm.capacity, capacityLimit)
  const form = { ...reconciled, capacity: capacityValid ? storedForm.capacity : '' }
  const customCapacity = selectionCurrent && storedForm.capacityChoice === 'custom'
  const capacityChoice = selectionCurrent ? customCapacity ? 'custom' : form.capacity : ''
  const dates = form.scheduleType === 'recurring' ? recurringDates(form) : []
  const times = scheduleCreationTimes(form)
  const locked = saving || checking || Boolean(uncertain)
  const available = ready && catalogs.students.some(eligibleScheduleStudent) && catalogs.instruments.some((row) => row.isActive) && catalogs.teachers.some((row) => row.isActive && row.userIsActive)
  const needsCatalogReload = [students, teachers, studios, instruments].some((request) => request.status === 'error') || Boolean(errors.studentId || errors.teacherId || errors.location) || ready && (!available || student && !instrument || instrument && !teacherOptions.length || preview.status === 'error')
  useEffect(() => { const key = Object.keys(errors)[0]; if (key) formRef.current?.elements.namedItem(key)?.focus() }, [errors])
  useEffect(() => { if (ready && !focusedRef.current) { focusedRef.current = true; formRef.current?.elements.namedItem('studentId')?.focus() } }, [ready])
  function updateField(key, value) {
    let next
    if (key === 'capacity') next = { ...form, capacity: value === 'custom' ? '' : value, capacityChoice: value, capacityContext: selectionContext }
    else if (key === 'customCapacity') next = { ...form, capacity: value, capacityChoice: 'custom', capacityContext: selectionContext }
    else {
      next = changeScheduleCreationForm(form, key, value, catalogs)
      if (['date', 'untilDate', 'scheduleType', 'startTime', 'durationMinutes', 'location'].includes(key) || next.studioId !== form.studioId || next.instrumentId !== form.instrumentId) next = { ...next, capacity: '', capacityChoice: '', capacityContext: null }
    }
    setForm(next); setErrors({}); setSubmitError(''); setInspection(null)
  }
  async function submit(event) {
    event.preventDefault()
    if (submissionRef.current || uncertain || !available) return
    if (!capacityReady || !capacityValid) { setErrors({ capacity: visit ? 'Pilih jumlah maksimal siswa berupa bilangan bulat positif.' : 'Pilih jumlah siswa sesuai tempat tersedia setelah ketersediaan Studio berhasil diperiksa.' }); return }
    submissionRef.current = true; setSaving(true); setErrors({}); setSubmitError('')
    try {
      const result = await (form.scheduleType === 'recurring' ? createRecurringSchedule : createSingleSchedule)(form, catalogs)
      if (result.created) await onCreated(result.created)
      else { setErrors(Object.fromEntries(Object.entries(result.errors || {}).map(([key, value]) => [key, scheduleFormMessage(value)]))); setSubmitError(scheduleFormMessage(result.error)); if (result.uncertain) setUncertain(result.payload || { recurring: true }) }
    } finally { submissionRef.current = false; setSaving(false) }
  }
  async function inspect() {
    if (submissionRef.current || !uncertain) return
    submissionRef.current = true; setChecking(true); setInspection(null)
    try { setInspection(await (uncertain.recurring ? inspectRecurringSchedule(form) : inspectUncertainSchedule(uncertain))) }
    catch (error) { setInspection({ error: scheduleFormMessage(scheduleApiError(error).error) }) }
    finally { submissionRef.current = false; setChecking(false) }
  }
  const field = (name, label, icon, placeholder, options, extra = {}) => <ScheduleFormField name={name} label={label} icon={icon} placeholder={placeholder} options={options} value={form[name]} onChange={updateField} error={errors[name]} disabled={locked || !ready} {...extra} />
  const weekday = validScheduleDate(form.date) ? new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Makassar', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${form.date}T12:00:00+08:00`)) : ''
  return <Dialog open onOpenChange={(open) => { if (!submissionRef.current) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog schedule-create-form" closeLabel="Tutup modal Tambah Jadwal Baru"
      onInteractOutside={(event) => { if (submissionRef.current || event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Calendar size={42} strokeWidth={1.3} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Tambah Jadwal Baru</DialogTitle><DialogDescription className="schedule-dialog-description">Masukkan informasi sesi les musik.</DialogDescription></div>
      </header>
      {[['siswa', students], ['pengajar', teachers], ['instrumen', instruments], ['studio', studios]].map(([label, request]) => <StudioRequestState key={label} request={{ ...request, error: scheduleFormMessage(request.error) }} label={label} />)}
      {needsCatalogReload && <Button className="schedule-cancel schedule-catalog-refresh" disabled={locked} onClick={() => { void students.load(); void teachers.load(); void studios.load(); void instruments.load(); preview.load() }}>Muat Ulang Pilihan</Button>}
      {ready && !available && <p className="schedule-field-help" role="status">Pilihan siswa, instrumen, atau pengajar belum tersedia. Periksa data terkait sebelum menyimpan.</p>}
      <form ref={formRef} onSubmit={submit} noValidate className="schedule-dialog-form" aria-busy={saving || checking}>
        <div className="schedule-dialog-fields">
          <div>{field('studentId', 'Siswa', User, 'Pilih siswa', catalogs.students.filter(eligibleScheduleStudent).map((row) => ({ value: row.id, label: row.name })))}<p className="schedule-field-help">{form.scheduleType === 'recurring' ? 'Siswa lainnya dapat ditambahkan melalui Detail masing-masing pertemuan.' : 'Siswa lainnya dapat ditambahkan melalui Detail Jadwal.'}</p></div>
          <div className="schedule-form-columns">
            <ScheduleFormField name="instrument" label="Instrumen Utama" icon={Music} placeholder="Mengikuti siswa" options={[]} value={instrument?.name || ''} readOnly hideReadOnlyChevron onChange={() => {}} disabled={locked} />
            {field('teacherId', 'Pengajar', Users, 'Pilih pengajar', teacherOptions.map((row) => ({ value: row.id, label: row.name })), { disabled: locked || !ready || !instrument })}
          </div>
          {student && !instrument && <p className="schedule-form-error">Instrumen utama siswa belum tersedia atau tidak aktif. Periksa Data Siswa terlebih dahulu.</p>}
          {instrument && !teacherOptions.length && <p role="status" className="schedule-field-help">Belum ada pengajar aktif yang sesuai dengan instrumen utama siswa.</p>}
          {field('scheduleType', 'Jenis Jadwal', Calendar, 'Pilih jenis jadwal', [{ value: 'single', label: 'Satu kali pertemuan' }, { value: 'recurring', label: 'Berulang setiap minggu' }])}
          <div className={form.scheduleType === 'recurring' ? 'schedule-form-columns' : undefined}>
            <ScheduleDateField name="date" label={form.scheduleType === 'recurring' ? 'Tanggal Mulai' : 'Tanggal Les'} value={form.date} onChange={updateField} disabled={locked || !ready} error={errors.date} help={form.scheduleType === 'recurring' ? undefined : weekday ? `${weekday} · WITA` : 'Semua jam menggunakan WITA.'} />
            {form.scheduleType === 'recurring' && <ScheduleDateField name="untilDate" label="Tanggal Akhir" value={form.untilDate} min={form.date || undefined} onChange={updateField} disabled={locked || !ready} error={errors.untilDate || (form.date && form.untilDate && !dates.length ? 'Periksa periode tanggal, maksimal 366 hari.' : '')} />}
          </div>
          {dates.length > 0 && <section className="schedule-creation-capacity" aria-label="Periode jadwal berulang"><p role="status">Setiap hari {new Intl.DateTimeFormat('id-ID', {weekday:'long', timeZone:'Asia/Makassar'}).format(new Date(`${dates[0]}T12:00:00+08:00`))}<br />{dates.length} pertemuan selama {formatScheduleDate(dates[0])}–{formatScheduleDate(dates.at(-1))}.</p></section>}
          {field('durationMinutes', 'Durasi Les', Clock, 'Pilih durasi', scheduleCreationRules.durationMinutes.map((value) => ({ value: String(value), label: `${value} menit` })))}
          <div className="schedule-form-columns">{field('startTime', 'Jam Mulai', Clock, 'Pilih jam mulai', creationTimeOptions)}
            <div><ScheduleFormField name="endTime" label="Jam Selesai" icon={Clock} placeholder="Mengikuti durasi" options={[]} value={times ? `${times.endTime} WITA` : ''} readOnly hideReadOnlyChevron onChange={() => {}} disabled={locked} />{times && times.endDate !== form.date && <p className="schedule-field-help">Selesai pada {formatScheduleDate(times.endDate)}.</p>}</div>
          </div>
          <div><ScheduleFormField name="location" label="Studio/Lokasi" icon={MapPin} placeholder="Pilih Studio atau Visit" options={[...studioOptions.map((row) => ({ value: row.id, label: row.name })), { value: 'Visit', label: 'Visit' }]} value={visit ? 'Visit' : form.studioId} onChange={updateField} error={errors.location} disabled={locked || !ready || !form.teacherId} />{!visit && studio?.location && <p className="schedule-field-help">{studio.location}</p>}</div>
          {visit && <div className="schedule-visit-fields">
            <div className="schedule-form-field"><label htmlFor="new-schedule-visitAddress">Alamat Visit<span className="schedule-required" aria-hidden="true">*</span></label><Input id="new-schedule-visitAddress" name="visitAddress" required maxLength={500} value={form.visitAddress} disabled={locked} onChange={(event) => updateField('visitAddress', event.target.value)} aria-invalid={Boolean(errors.visitAddress)} aria-describedby={errors.visitAddress ? 'visit-address-error' : undefined} />{errors.visitAddress && <p id="visit-address-error" className="schedule-form-error">{errors.visitAddress}</p>}</div>
            <div className="schedule-form-field"><label htmlFor="new-schedule-visitNotes">Catatan Lokasi <span className="schedule-optional">(Opsional)</span></label><Input id="new-schedule-visitNotes" name="visitNotes" maxLength={1000} value={form.visitNotes} disabled={locked} onChange={(event) => updateField('visitNotes', event.target.value)} aria-invalid={Boolean(errors.visitNotes)} aria-describedby={errors.visitNotes ? 'visit-notes-error' : undefined} />{errors.visitNotes && <p id="visit-notes-error" className="schedule-form-error">{errors.visitNotes}</p>}</div>
          </div>}
          {!visit && dates.length > 0 && times && <p className="schedule-field-help">Memeriksa {dates.length} pertemuan × {Number(form.durationMinutes) / 30} rentang waktu = {dates.length * Number(form.durationMinutes) / 30} pemeriksaan. Semua tanggal harus selesai diperiksa sebelum jumlah siswa dapat dipilih.</p>}
          <ScheduleCreationCapacity form={form} request={preview} locked={locked} />
          <div><ScheduleFormField name="capacity" label="Jumlah Maksimal Siswa dalam Sesi" icon={Users} placeholder="Pilih jumlah siswa" options={capacityChoiceOptions(capacityLimit)} value={capacityChoice} onChange={updateField} error={errors.capacity} disabled={locked || !ready || !capacityReady || capacityLimit < 1} aria-describedby={`schedule-capacity-help${errors.capacity ? ' new-schedule-capacity-error' : ''}`} />
            {customCapacity && <div className="schedule-form-field schedule-custom-capacity"><label htmlFor="custom-schedule-capacity">Jumlah Siswa Lainnya</label><Input id="custom-schedule-capacity" name="customCapacity" type="number" inputMode="numeric" min="1" max={capacityLimit} step="1" required value={storedForm.capacity} disabled={locked} onChange={(event) => updateField('customCapacity', event.target.value)} aria-invalid={Boolean(storedForm.capacity && !capacityValid)} aria-describedby="schedule-capacity-help custom-capacity-error" /><p id="custom-capacity-error" className="schedule-form-error" role="alert">{storedForm.capacity && !capacityValid ? `Masukkan bilangan bulat positif, maksimal ${capacityLimit} siswa.` : ''}</p></div>}
            <p id="schedule-capacity-help" className="schedule-field-help">{visit ? 'Tentukan jumlah maksimal siswa yang mengikuti sesi Visit.' : capacityReady && capacityLimit > 0 ? `Pilih hingga ${capacityLimit} siswa sesuai tempat tersedia sepanjang sesi. Pilih kembali jika waktu atau Studio berubah.` : 'Pilihan tersedia setelah ketersediaan Studio berhasil diperiksa dan masih ada tempat.'}</p>
          </div>
          {form.scheduleType === 'recurring' && <section className="schedule-creation-capacity" aria-labelledby="recurring-summary-title"><h3 id="recurring-summary-title">Ringkasan Jadwal Berulang</h3>{dates.length > 0 && <><p>{form.startTime || 'pilih jam'}–{times?.endTime || '—'} WITA, {form.durationMinutes || '—'} menit.</p><p>{catalogs.teachers.find(row=>row.id===form.teacherId)?.name || 'Pilih pengajar'} · {visit ? form.visitAddress || 'Visit' : studio?.name || 'Pilih Studio'} · Maksimal {form.capacity || '—'} siswa.</p><details><summary>Lihat Semua Pertemuan</summary><ul>{dates.map(date=><li key={date}>{formatScheduleDate(date)}, {form.startTime}–{times?.endTime} WITA</li>)}</ul></details></>}</section>}
          <p className="sr-only" role="status">{student ? `Instrumen utama ${instrument?.name || 'belum tersedia'}. ${teacherOptions.length} pengajar sesuai tersedia.` : ''}</p>
        </div>
        <p className="schedule-form-error" role="alert">{submitError || (Object.keys(errors).length ? 'Jadwal belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <p className="sr-only" role="status">{checking ? 'Sedang memeriksa hasil penyimpanan jadwal.' : saving ? 'Sedang menyimpan jadwal. Mohon tunggu.' : ''}</p>
        {uncertain && <section className="schedule-uncertain-result" aria-label="Pemeriksaan hasil penyimpanan">
          <Button className="schedule-cancel" loading={checking} loadingText="Memeriksa..." disabled={saving} onClick={inspect}>Periksa Daftar Jadwal</Button>
          {inspection?.error && <p role="alert" className="schedule-form-error">{inspection.error}</p>}
          {inspection?.found ? <><p role="status">Ditemukan jadwal dengan siswa, waktu, dan lokasi yang sesuai. Periksa jadwal tersebut sebelum mencoba menyimpan kembali.</p><Button className="schedule-cancel" onClick={() => onFound(inspection.found)}>Lihat Jadwal yang Ditemukan</Button></> : inspection?.message && <><p role="status">{scheduleFormMessage(inspection.message)}</p><Button className="schedule-cancel" disabled={Boolean(uncertain.recurring)} onClick={() => { setUncertain(null); setInspection(null); setSubmitError('Pastikan daftar sudah diperiksa sebelum menekan Simpan. Penyimpanan ulang hanya dilakukan atas pilihan Anda.') }}>Saya Sudah Memeriksa, Izinkan Coba Simpan Kembali</Button></>}
        </section>}
        <footer className="schedule-dialog-footer"><DialogClose asChild><Button className="schedule-cancel" disabled={saving || checking}>Batal</Button></DialogClose><Button type="submit" className="schedule-save" loading={saving} loadingText="Menyimpan Jadwal..." disabled={!available || !capacityValid || Boolean(uncertain) || checking}>Simpan Jadwal</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
