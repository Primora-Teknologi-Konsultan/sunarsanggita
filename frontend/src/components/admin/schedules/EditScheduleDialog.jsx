import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, Clock, MapPin, Music, Pencil, Users } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useApiResource } from '@/hooks/useApiResource'
import { useCreationCapacity } from '@/hooks/useCreationCapacity'
import { scheduleApiError, isActiveScheduleEnrollment, confirmationLabels } from '@/services/schedules'
import { availableScheduleStudios, creationTimeOptions, scheduleCreationRules, scheduleCreationTimes, scheduleDurationOptions } from '@/services/scheduleCreation'
import { activeEditParticipants, editTeacherOptions, inspectScheduleEdit, scheduleEditEligibility, scheduleEditForm, scheduleEditError, updateSharedSchedule } from '@/services/scheduleEditing'
import { capacityChoiceOptions, scheduleFormMessage } from '@/utils/creationCapacity'
import { formatScheduleDate, scheduleDate } from '@/utils/scheduleDates'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import ScheduleFormField from './ScheduleFormField'
import ScheduleDateField from './ScheduleDateField'
import './addScheduleDialog.css'
import './detailScheduleDialog.css'
import './editScheduleDialog.css'

function EditSessionForm({ schedule, reader, teachers, studios, instruments, onSaved, onReload, onBusyChange }) {
  const [form, setForm] = useState(() => scheduleEditForm(schedule))
  const [customCapacity, setCustomCapacity] = useState(schedule.classCapacity > 50)
  const [errors, setErrors] = useState({}), [message, setMessage] = useState(''), [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false), [checking, setChecking] = useState(false), [uncertain, setUncertain] = useState(null), [inspection, setInspection] = useState(null), [stale, setStale] = useState(false)
  const [now, setNow] = useState(Date.now)
  const formRef = useRef(null), submissionRef = useRef(false), alive = useRef(true), inspectionRequest = useRef(null)
  useEffect(() => { alive.current = true; return () => { alive.current = false; inspectionRequest.current?.abort() } }, [])
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { const name = Object.keys(errors)[0]; if (name) formRef.current?.elements.namedItem(name === 'capacity' && !formRef.current?.elements.namedItem('capacity') ? 'capacityChoice' : name)?.focus() }, [errors])
  const catalogs = { teachers: teachers.data || [], studios: studios.data || [], instruments: instruments.data || [] }
  const ready = [teachers, studios, instruments].every(request => request.status === 'success')
  const teacherOptions = editTeacherOptions(schedule, catalogs)
  const studioOptions = availableScheduleStudios(form.teacherId, catalogs)
  const studio = studioOptions.find(row => row.id === form.studioId)
  const preview = useCreationCapacity(form, studio, reader, { excludeScheduleId: schedule.scheduleId, storedDurationMinutes: schedule.durationMinutes })
  const visit = form.locationType === 'VISIT'
  const active = activeEditParticipants(schedule)
  const eligibility = scheduleEditEligibility(schedule, now)
  const times = scheduleCreationTimes(form, schedule.durationMinutes)
  const locked = saving || checking || Boolean(uncertain) || stale
  const capacityReady = visit || preview.status === 'success'
  const fits = visit || capacityReady && active.length <= preview.data.summary.remaining
  const maxCapacity = visit ? scheduleCreationRules.maxStoredCapacity : studio?.maxCapacity || 0
  const choices = capacityChoiceOptions(maxCapacity)
  if (!customCapacity && form.capacity && !choices.some(row => row.value === form.capacity)) choices.unshift({ value: form.capacity, label: form.capacity+' siswa', disabled: true })
  const field = (name, label, icon, placeholder, options, extra = {}) => <ScheduleFormField name={name} label={label} icon={icon} placeholder={placeholder} options={options} value={form[name]} onChange={updateField} error={errors[name]} disabled={locked || !ready || Boolean(eligibility)} {...extra} />
  function updateField(name, value) {
    if (name === 'capacityChoice') setCustomCapacity(value === 'custom')
    setForm(previous => {
      let next = { ...previous, [name]: value }
      if (name === 'teacherId' && !availableScheduleStudios(value, catalogs).some(row => row.id === previous.studioId)) next.studioId = ''
      if (name === 'location') next = { ...previous, locationType: value === 'Visit' ? 'VISIT' : 'STUDIO', studioId: value === 'Visit' ? '' : value }
      if (next.locationType === 'STUDIO') { next.visitAddress = ''; next.visitNotes = '' }
      if (name === 'capacityChoice') { next.capacity = value === 'custom' ? '' : value }
      return next
    })
    setErrors({}); setMessage(''); setNotice('')
  }
  async function submit(event) {
    event.preventDefault()
    if (submissionRef.current || locked || !ready || eligibility || !capacityReady || !fits) return
    submissionRef.current = true; setSaving(true); onBusyChange(true); setErrors({}); setMessage(''); setNotice('')
    try {
      const result = await updateSharedSchedule(form, schedule, catalogs)
      if (!alive.current) return
      if (result.saved) await onSaved(result.saved)
      else if (result.noop) setNotice('Belum ada perubahan untuk disimpan.')
      else { setErrors(result.errors || {}); setMessage(result.error || 'Periksa isian yang ditandai.'); if (result.uncertain) { reader.clear(); setUncertain(result.patch) }; if (result.stale) setStale(true) }
    } finally {
      submissionRef.current = false
      if (alive.current) { setSaving(false); onBusyChange(false) }
    }
  }
  async function reloadCatalogs() {
    if (locked) return
    reader.clear()
    await Promise.all([teachers.load({ keepData: true }), studios.load({ keepData: true }), instruments.load({ keepData: true })])
    if (alive.current) preview.load()
  }
  async function inspect() {
    if (inspectionRequest.current || !uncertain) return
    const controller = new AbortController(); inspectionRequest.current = controller; setChecking(true); onBusyChange(true)
    try { reader.clear(); const result = await inspectScheduleEdit(schedule.scheduleId, uncertain, { signal: controller.signal }); if (alive.current) setInspection(result) }
    catch (error) { if (alive.current && !controller.signal.aborted) setInspection({ error: scheduleEditError(error).error }) }
    finally { inspectionRequest.current = null; if (alive.current) { setChecking(false); onBusyChange(false) } }
  }
  return <form ref={formRef} noValidate onSubmit={submit} className="schedule-dialog-form" aria-busy={saving || checking}>
    <section className="schedule-edit-participants-section" aria-labelledby="edit-participants-title">
      <h3 id="edit-participants-title">Peserta Sesi</h3>
      {schedule.seriesId && <p>Perubahan hanya untuk pertemuan ini.</p>}
      {active.length ? <ul className="schedule-edit-participants">{active.map(row => <li key={row.enrollmentId}><span className="schedule-edit-participant-name">{row.student}</span><span className="schedule-edit-participant-confirmation">Konfirmasi: {confirmationLabels[row.confirmationStatus]}</span></li>)}</ul> : <p>Belum ada peserta aktif.</p>}
      {schedule.enrollments.some(row => !isActiveScheduleEnrollment(row)) && <details className="schedule-inactive-participants"><summary><h4>Riwayat Peserta</h4><ChevronDown size={18} aria-hidden="true" /></summary><ul className="schedule-edit-participants">{schedule.enrollments.filter(row => !isActiveScheduleEnrollment(row)).map(row => <li key={row.enrollmentId}><span className="schedule-edit-participant-name">{row.student}</span><span className="schedule-edit-participant-confirmation">Konfirmasi: {confirmationLabels[row.confirmationStatus]}</span></li>)}</ul></details>}
      <p className="schedule-field-help">{active.length} peserta aktif.</p>
    </section>
    {eligibility ? <p className="schedule-api-notice" role="status">{eligibility}</p> : <>
      {[['pengajar', teachers], ['Studio', studios], ['instrumen', instruments]].map(([label, request]) => <StudioRequestState key={label} request={{ ...request, error: scheduleFormMessage(request.error) }} label={label} />)}
      {ready && (preview.status === 'error' || !teacherOptions.length || !visit && !studio) && <Button variant="outline" className="schedule-cancel" disabled={locked} onClick={reloadCatalogs}>Muat Ulang Pilihan</Button>}
      <div className="schedule-dialog-fields">
        <div className="schedule-edit-columns">
          <ScheduleFormField name="instrument" label="Instrumen" icon={Music} value={schedule.instrument} options={[]} readOnly hideReadOnlyChevron disabled={locked} onChange={() => {}} />
          {field('teacherId', 'Pengajar', Users, 'Pilih pengajar', [...teacherOptions.map(row => ({ value: row.id, label: row.name })), ...(!teacherOptions.some(row => row.id === form.teacherId) ? [{ value: form.teacherId, label: schedule.teacher+' (perlu diperiksa)', disabled: true }] : [])])}
        </div>
        <div className="schedule-edit-columns">
          <ScheduleDateField name="date" label="Tanggal Les" value={form.date} min={scheduleDate()} onChange={updateField} disabled={locked || !ready} error={errors.date} help="Waktu WITA." />
          {field('durationMinutes', 'Durasi Les', Clock, 'Pilih durasi', scheduleDurationOptions(schedule.durationMinutes).map(value => ({ value: String(value), label: value+' menit' })))}
        </div>
        <div className="schedule-edit-columns">
          {field('startTime', 'Jam Mulai', Clock, 'Pilih jam mulai', creationTimeOptions)}
          <div><ScheduleFormField name="endTime" label="Jam Selesai" icon={Clock} value={times ? times.endTime+' WITA' : ''} options={[]} readOnly hideReadOnlyChevron disabled={locked} onChange={() => {}} />{times && times.endDate !== form.date && <p className="schedule-field-help">Selesai pada {formatScheduleDate(times.endDate)}.</p>}</div>
        </div>
        <ScheduleFormField name="location" label="Studio/Lokasi" icon={MapPin} placeholder="Pilih Studio atau Visit" options={[...studioOptions.map(row => ({ value: row.id, label: row.name })), ...(!visit && form.studioId && !studio ? [{ value: form.studioId, label: schedule.studio || 'Studio sebelumnya', disabled: true }] : []), { value: 'Visit', label: 'Visit' }]} value={visit ? 'Visit' : form.studioId} onChange={updateField} error={errors.location} disabled={locked || !ready} />
        {!visit && studio?.location && <p className="schedule-field-help">{studio.location}</p>}
        {visit && <div className="schedule-visit-fields">
          {[['visitAddress', 'Alamat Visit', 500], ['visitNotes', 'Catatan Lokasi', 1000]].map(([name,label,max]) => <div className="schedule-form-field" key={name}><label htmlFor={'edit-schedule-'+name}>{label}{name === 'visitNotes' ? ' (Opsional)' : <span aria-hidden="true">*</span>}</label><Input id={'edit-schedule-'+name} name={name} maxLength={max} required={name === 'visitAddress'} disabled={locked} value={form[name]} onChange={event => updateField(name,event.target.value)} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? 'edit-'+name+'-error' : undefined} />{errors[name] && <p className="schedule-form-error" id={'edit-'+name+'-error'}>{errors[name]}</p>}</div>)}
        </div>}
        {visit ? <p className="schedule-field-help">Visit tidak menggunakan tempat di Studio.</p> : <section className="schedule-creation-capacity" aria-labelledby="edit-capacity-title" aria-busy={preview.status === 'loading'}>
          <h3 id="edit-capacity-title">Ketersediaan Studio</h3>
          {preview.status === 'idle' && <p>Lengkapi tanggal, durasi, jam, dan Studio.</p>}
          <StudioRequestState request={preview} label="ketersediaan Studio" onRetry={() => { if (!locked) preview.load() }} />
          {preview.data && <><dl className="schedule-capacity-summary"><div><dt>Kapasitas Studio</dt><dd>{preview.data.summary.capacity} siswa</dd></div><div><dt>Terisi sesi lain</dt><dd>{preview.data.summary.used} siswa</dd></div><div><dt>Tempat Tersedia</dt><dd>{preview.data.summary.remaining} siswa</dd></div></dl>
            <p role="status">{fits ? `Tempat cukup untuk ${active.length} peserta.` : 'Tempat belum cukup untuk seluruh peserta. Pilih waktu atau Studio lain.'}</p>
            <details className="schedule-edit-capacity-details"><summary>Lihat Rincian Kapasitas</summary><p>Terisi menunjukkan jumlah tertinggi dari sesi lain; tersedia menunjukkan sisa paling sedikit sepanjang sesi.</p><ul>{preview.data.rows.map(row => <li key={row.date+row.startTime}>{formatScheduleDate(row.date)}, {row.startTime}–{row.endTime} WITA: {row.studio.remaining} tempat tersedia.</li>)}</ul><p>Kapasitas sesi bukan pemesanan tempat Studio.</p></details>
            <p className="schedule-field-help">Ketersediaan dapat berubah.</p></>}
        </section>}
        <ScheduleFormField name="capacityChoice" label="Kapasitas Sesi" icon={Users} placeholder="Pilih jumlah siswa" options={choices} value={customCapacity ? 'custom' : form.capacity} onChange={updateField} error={errors.capacity} disabled={locked || !capacityReady || !ready} />
        {customCapacity && <div className="schedule-form-field"><label htmlFor="edit-schedule-capacity">Jumlah Siswa</label><Input id="edit-schedule-capacity" name="capacity" type="number" inputMode="numeric" min={Math.max(1,active.length)} max={maxCapacity} step="1" value={form.capacity} disabled={locked} onChange={event=>updateField('capacity',event.target.value)} aria-invalid={Boolean(errors.capacity)} aria-describedby={errors.capacity ? 'new-schedule-capacityChoice-error' : undefined} /></div>}
        <p className="schedule-field-help">Minimal {Math.max(1,active.length)} siswa.</p>
        <div className="schedule-form-field"><label htmlFor="edit-schedule-reason">Alasan Perubahan (Opsional)</label><textarea id="edit-schedule-reason" className="schedule-edit-reason" name="reason" rows={3} placeholder="Contoh: menyesuaikan ketersediaan pengajar" value={form.reason} maxLength={500} disabled={locked} onChange={event=>updateField('reason',event.target.value)} aria-invalid={Boolean(errors.reason)} aria-describedby={errors.reason ? 'edit-reason-error' : undefined} />{errors.reason && <p id="edit-reason-error" className="schedule-form-error" role="alert">{errors.reason}</p>}</div>
      </div>
    </>}
    <p className="schedule-form-error" role="alert">{message || errors.session || errors.instrument || (Object.keys(errors).length ? 'Periksa isian yang ditandai.' : '')}</p>
    <p role="status">{notice || (saving ? 'Sedang menyimpan perubahan...' : checking ? 'Sedang memeriksa jadwal...' : '')}</p>
    {stale && <Button variant="outline" className="schedule-cancel" disabled={saving} onClick={onReload}>Muat Ulang Data Sesi</Button>}
    {uncertain && <section className="schedule-uncertain-result" aria-label="Pemeriksaan hasil perubahan"><p>Jangan simpan ulang sebelum hasil perubahan dipastikan.</p><Button variant="outline" className="schedule-cancel" loading={checking} loadingText="Memeriksa..." disabled={saving} onClick={inspect}>Periksa Hasil Perubahan</Button>{inspection?.error && <p role="alert">{inspection.error}</p>}{inspection?.slot && <><p role="status">{inspection.message}</p><Button variant="outline" className="schedule-cancel" disabled={checking} onClick={() => onSaved({ scheduleId: inspection.slot.scheduleId, date: inspection.slot.date, observed: true })}>Lihat Jadwal Saat Ini</Button></>}</section>}
    <footer className="schedule-dialog-footer schedule-edit-footer"><DialogClose asChild><Button variant="outline" className="schedule-cancel" disabled={saving || checking}>Batal</Button></DialogClose><Button type="submit" variant="default" className="schedule-save" loading={saving} loadingText="Menyimpan Perubahan..." disabled={locked || !ready || Boolean(eligibility) || !capacityReady || !fits}>Simpan Perubahan</Button></footer>
  </form>
}

export default function EditScheduleDialog({ scheduleId, reader, teachers, studios, instruments, onSaved, onOpenChange, returnFocusRef, fallbackFocusRef }) {
  const fetcher = useCallback(options => reader.detail(scheduleId, { ...options, fresh: true }), [reader, scheduleId])
  const request = useApiResource(fetcher, scheduleApiError)
  const [busy, setBusy] = useState(false)
  return <Dialog open onOpenChange={open => { if (!busy) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog edit-schedule-dialog schedule-create-form" closeLabel="Tutup modal Edit Jadwal" onEscapeKeyDown={event => { if (busy) event.preventDefault() }} onInteractOutside={event => { if (busy || event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }} onCloseAutoFocus={event => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}>
      <header className="schedule-dialog-header schedule-edit-header"><span className="schedule-dialog-header-icon"><Pencil size={44} strokeWidth={1.4} aria-hidden="true" /></span><div><DialogTitle className="schedule-dialog-title">Edit Jadwal</DialogTitle><DialogDescription className="schedule-dialog-description">Perubahan berlaku untuk seluruh siswa dalam sesi ini.</DialogDescription></div></header>
      <StudioRequestState request={{ ...request, error: scheduleFormMessage(request.error) }} label="detail sesi" />
      {request.status === 'success' && <EditSessionForm schedule={request.data} reader={reader} teachers={teachers} studios={studios} instruments={instruments} onSaved={onSaved} onReload={() => request.load()} onBusyChange={setBusy} />}
    </DialogContent>
  </Dialog>
}
