import { useEffect, useRef, useState } from 'react'
import { ClipboardList, Info } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { studentStatusLabel, studentToApiForm, validateApiStudent } from '@/services/students'
import StudentFormFields from './StudentFormFields'

export default function StudentEditorForm({ student, onSave, instruments, guardians, onGuardianAvailable, savingRef }) {
  const [form, setForm] = useState(() => studentToApiForm(student))
  const [errors, setErrors] = useState({}), [submitError, setSubmitError] = useState('')
  const [duplicate, setDuplicate] = useState(null), [createdGuardian, setCreatedGuardian] = useState(null)
  const [saving, setSaving] = useState(false)
  const [confirmStatus, setConfirmStatus] = useState(false)
  const formRef = useRef(null), saveButton = useRef(null), confirmCancel = useRef(null)
  const statusChanged = student && form.status !== student.status
  const ready = instruments.status === 'success' && (form.contactType === 'self' || guardians.status === 'success')
  const available = ready && (Boolean(student) || instruments.data.some((row) => row.isActive))
  useEffect(() => { formRef.current?.elements.namedItem('name')?.focus() }, [])
  useEffect(() => { const key = Object.keys(errors)[0]; if (key) formRef.current?.querySelector(`[name="${key}"]`)?.focus() }, [errors])
  function changeField(name, value) { setForm((previous) => ({ ...previous, [name]: value })); setErrors({}); setSubmitError(''); setDuplicate(null) }
  function selectGuardian(guardian, created = false) {
    onGuardianAvailable(guardian)
    setForm((previous) => ({ ...previous, contactType: 'guardian', guardianMode: 'existing', guardianId: guardian.id, guardianName: '', guardianPhone: '' }))
    if (created) setCreatedGuardian(guardian)
    setDuplicate(null); setErrors({}); setSubmitError('')
  }
  function submit(event) {
    event.preventDefault()
    if (savingRef.current || !available || confirmStatus) return
    if (!statusChanged) {
      void save()
      return
    }
    const nextErrors = validateApiStudent(form, instruments.data || [], guardians.data || [], student)
    setErrors(nextErrors); setSubmitError(''); setDuplicate(null)
    if (!Object.keys(nextErrors).length) setConfirmStatus(true)
  }
  async function save() {
    if (savingRef.current || !available) return
    savingRef.current = true; setSaving(true); setSubmitError(''); setDuplicate(null)
    try {
      const result = await onSave(form, (guardian) => selectGuardian(guardian, true))
      setErrors(result.errors || {}); setSubmitError(result.error || '')
      setDuplicate(result.duplicateGuardian || null)
    } catch { setSubmitError('Data belum berhasil diproses. Periksa daftar sebelum mencoba menyimpan kembali.') }
    finally { savingRef.current = false; setSaving(false); setConfirmStatus(false) }
  }
  return <><form ref={formRef} onSubmit={submit} noValidate aria-busy={saving}>
    <StudentFormFields form={form} onChange={changeField} errors={errors} student={student} instruments={instruments} guardians={guardians} disabled={saving} />
    {createdGuardian && <p className="student-contact-info" role="status">Wali {createdGuardian.name} sudah tersimpan dan dipilih. Data wali tetap tersedia jika Anda membatalkan form siswa.</p>}
    {!student && <section className="schedule-detail-info student-add-info" aria-labelledby="student-add-info-title">
      <h3 id="student-add-info-title"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3><ul><li>Kontak digunakan untuk konfirmasi dan pengingat jadwal les.</li><li>Wali baru disimpan lebih dulu dan tetap tersedia jika data siswa gagal disimpan.</li></ul>
    </section>}
    <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Data belum disimpan. Periksa isian yang ditandai.' : '')}</p>
    {duplicate && <div className="student-contact-info"><p>{duplicate.name} — {duplicate.whatsapp}. Pastikan data wali sesuai.</p>
      <Button className="schedule-cancel" onClick={() => selectGuardian(duplicate)}>Gunakan Wali Ini</Button></div>}
    <p className="sr-only" role="status">{saving ? 'Sedang menyimpan data siswa.' : ''}</p>
    <footer className={`schedule-dialog-footer ${student ? 'student-edit-footer' : 'student-add-footer'}`}>
      <DialogClose asChild><Button className="schedule-cancel" disabled={saving}>Batal</Button></DialogClose>
      <Button ref={saveButton} type="submit" className="schedule-save" loading={saving} disabled={!available} loadingText={student ? 'Menyimpan Perubahan...' : 'Menyimpan...'}>{student ? 'Simpan Perubahan' : 'Simpan'}</Button>
    </footer>
  </form>
    {confirmStatus && <Dialog open onOpenChange={open => { if (!open && !savingRef.current) setConfirmStatus(false) }}>
      <DialogContent className="add-schedule-dialog student-action-dialog student-status-confirm-dialog" closeLabel="Tutup konfirmasi perubahan status"
        onOpenAutoFocus={event => { event.preventDefault(); confirmCancel.current?.focus() }}
        onCloseAutoFocus={event => { event.preventDefault(); saveButton.current?.focus() }}>
        <header className="schedule-dialog-header">
          <span className="schedule-dialog-header-icon"><ClipboardList size={40} aria-hidden="true" /></span>
          <div>
            <DialogTitle className="schedule-dialog-title">Simpan Perubahan Status?</DialogTitle>
            <DialogDescription className="schedule-dialog-description">
              Ubah status {student.name} dari {studentStatusLabel(student.status)} menjadi {studentStatusLabel(form.status)}? Jadwal lama tetap tersimpan.
            </DialogDescription>
          </div>
        </header>
        <footer className="student-record-actions" aria-busy={saving}>
          <Button ref={confirmCancel} variant="outline" disabled={saving} onClick={() => setConfirmStatus(false)}>Batal</Button>
          <Button variant="default" loading={saving} loadingText="Menyimpan..." keepFocusWhileLoading
            onClick={event => { event.currentTarget.focus(); void save() }}>Ya, Simpan Perubahan</Button>
        </footer>
      </DialogContent>
    </Dialog>}
  </>
}
