import { useCallback } from 'react'
import { ClipboardList, Music, Phone, User, Users } from 'lucide-react'
import ScheduleFormField from '@/components/admin/schedules/ScheduleFormField'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { useApiResource } from '@/hooks/useApiResource'
import { getGuardian } from '@/services/guardians'
import { studentApiError, studentStatusLabels } from '@/services/students'
import StudentFormInput from './StudentFormInput'

const statusOptions = Object.entries(studentStatusLabels).map(([value, label]) => ({ value, label }))

function GuardianPreview({ id }) {
  const fetcher = useCallback((options) => getGuardian(id, options), [id])
  const request = useApiResource(fetcher, studentApiError)
  return <div className="student-contact-info">
    <StudioRequestState request={request} label="detail wali" />
    {request.data && <><dl><div><dt>Nama Wali</dt><dd>{request.data.name}</dd></div><div><dt>WhatsApp Wali</dt><dd>{request.data.whatsapp}</dd></div></dl>
      <p>Wali ini bisa digunakan beberapa siswa. Nama dan nomor wali tetap sama saat Anda mengganti pilihan.</p></>}
  </div>
}

function ContactChoices({ name, legend, value, onChange, options, disabled, error }) {
  return <fieldset className="student-contact-choices" disabled={disabled} aria-describedby={error ? `${name}-error` : undefined}>
    <legend>{legend}</legend><div>{options.map(([id, label]) => <label className="student-contact-choice" key={id}>
      <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(name, id)} /><span><span className="student-choice-mark" aria-hidden="true">✓</span>{label}</span>
    </label>)}</div>{error && <p id={`${name}-error`} className="schedule-form-error">{error}</p>}
  </fieldset>
}

export default function StudentFormFields({ form, onChange, errors, student, instruments, guardians, disabled }) {
  const multiInstrument = student?.instruments.length > 1
  const selected = instruments.data?.find((row) => row.id === form.instrument)
  const instrumentOptions = (instruments.data || []).filter((row) => row.isActive).map((row) => ({ value: row.id, label: row.name }))
  if (student?.primaryInstrumentId && !instrumentOptions.some((row) => row.value === student.primaryInstrumentId)) instrumentOptions.unshift({ value: student.primaryInstrumentId, label: `${student.instrument} (tersimpan)`, disabled: true })
  return <div className="schedule-dialog-fields">
    <StudentFormInput name="name" label="Nama Siswa" icon={User} placeholder="Masukkan nama lengkap siswa" autoComplete="name" maxLength={100}
      value={form.name} disabled={disabled} onChange={(event) => onChange('name', event.target.value)} error={errors.name} />
    <StudioRequestState request={instruments} label="instrumen" />
    <ScheduleFormField name="instrument" label="Instrumen Utama" icon={Music} placeholder="Pilih instrumen" options={instrumentOptions}
      value={multiInstrument ? student.instrument : form.instrument} onChange={onChange} readOnly={multiInstrument} disabled={disabled || instruments.status !== 'success'} error={errors.instrument} />
    {multiInstrument && <p className="student-contact-info">Instrumen terdaftar: {student.instruments.map((row) => row.name).join(', ')}. Instrumen utama tidak bisa diubah jika siswa memiliki beberapa instrumen. Semua instrumen tetap tersimpan.</p>}
    {!multiInstrument && student && !selected?.isActive && <p className="student-contact-info">Pertahankan instrumen lama atau pilih instrumen aktif untuk menggantinya.</p>}
    {instruments.status === 'success' && !instrumentOptions.length && <p role="status" className="student-contact-info">Belum ada instrumen aktif. Siswa baru belum bisa disimpan.</p>}
    {student && <ScheduleFormField name="status" label="Status Siswa" icon={ClipboardList} placeholder="Pilih status" options={statusOptions}
      value={form.status} onChange={onChange} disabled={disabled} error={errors.status} />}
    {student && form.status && form.status !== student.status && <div className="schedule-form-field">
      <label htmlFor="student-status-reason">Alasan Perubahan Status (opsional)</label>
      <textarea id="student-status-reason" name="statusReason" rows={3} maxLength={2000} value={form.statusReason} disabled={disabled}
        onChange={event => onChange('statusReason', event.target.value)} placeholder="Tulis alasan perubahan status"
        aria-invalid={Boolean(errors.statusReason)} aria-describedby={errors.statusReason ? 'student-status-reason-error' : undefined} />
      {errors.statusReason && <p id="student-status-reason-error" className="schedule-form-error">{errors.statusReason}</p>}
    </div>}
    <ContactChoices name="contactType" legend="Kontak untuk konfirmasi dan pengingat" value={form.contactType} onChange={onChange} disabled={disabled} error={errors.contactType}
      options={[["self", "Kontak siswa sendiri"], ["guardian", "Wali/Orang Tua"]]} />
    <StudentFormInput name="whatsapp" label="Nomor WhatsApp Siswa" icon={Phone} type="tel" inputMode="tel" autoComplete="tel" required={form.contactType === 'self'}
      helperText={form.contactType === 'self' ? 'Wajib diisi tanpa wali. Nomor wali tidak disalin.' : 'Opsional jika siswa memiliki nomor sendiri.'}
      placeholder="Contoh: 0812 0000 0000" value={form.whatsapp} disabled={disabled} onChange={(event) => onChange('whatsapp', event.target.value)} error={errors.whatsapp} />
    {form.contactType === 'guardian' && <>
      <StudioRequestState request={guardians} label="daftar wali" />
      <ContactChoices name="guardianMode" legend="Data Wali" value={form.guardianMode} onChange={onChange} disabled={disabled} error={errors.guardianMode}
        options={[["existing", "Wali Terdaftar"], ["new", "Wali Baru"]]} />
      {form.guardianMode === 'existing' ? <>
        <ScheduleFormField name="guardianId" label="Wali/Orang Tua" icon={Users} placeholder="Pilih wali terdaftar" options={(guardians.data || []).map((row) => ({ value: row.id, label: `${row.name} — ${row.whatsapp}` }))}
          value={form.guardianId} onChange={onChange} error={errors.guardianId} disabled={disabled || guardians.status !== 'success'} />
        {guardians.status === 'success' && !guardians.data.length && <p className="student-contact-info">Belum ada wali terdaftar. Pilih Wali Baru.</p>}
        {form.guardianId && <GuardianPreview key={form.guardianId} id={form.guardianId} />}
      </> : <>
        <StudentFormInput name="guardianName" label="Nama Wali/Orang Tua" icon={User} autoComplete="off" maxLength={100} placeholder="Masukkan nama wali"
          value={form.guardianName} disabled={disabled} onChange={(event) => onChange('guardianName', event.target.value)} error={errors.guardianName} />
        <StudentFormInput name="guardianPhone" label="Nomor WhatsApp Wali" icon={Phone} type="tel" inputMode="tel" autoComplete="off" placeholder="Contoh: 0812 0000 0000"
          value={form.guardianPhone} disabled={disabled} onChange={(event) => onChange('guardianPhone', event.target.value)} error={errors.guardianPhone} />
      </>}
    </>}
  </div>
}
