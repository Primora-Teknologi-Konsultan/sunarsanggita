import { useEffect, useRef, useState } from 'react'
import { Info } from 'lucide-react'
import { DialogClose } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { studentToApiForm } from '@/services/students'
import StudentFormFields from './StudentFormFields'

export default function StudentEditorForm({ student, onSave, instruments, guardians, onGuardianAvailable, savingRef }) {
  const [form, setForm] = useState(() => studentToApiForm(student))
  const [errors, setErrors] = useState({}), [submitError, setSubmitError] = useState('')
  const [duplicate, setDuplicate] = useState(null), [createdGuardian, setCreatedGuardian] = useState(null)
  const [saving, setSaving] = useState(false)
  const formRef = useRef(null)
  const ready = instruments.status === 'success' && (form.contactType === 'self' || guardians.status === 'success')
  const available = ready && (Boolean(student) || instruments.data.some((row) => row.isActive))
  useEffect(() => { formRef.current?.elements.namedItem('name')?.focus() }, [])
  useEffect(() => { const key = Object.keys(errors)[0]; if (key) formRef.current?.elements.namedItem(key)?.focus() }, [errors])
  function changeField(name, value) { setForm((previous) => ({ ...previous, [name]: value })); setErrors({}); setSubmitError(''); setDuplicate(null) }
  function selectGuardian(guardian, created = false) {
    onGuardianAvailable(guardian)
    setForm((previous) => ({ ...previous, contactType: 'guardian', guardianMode: 'existing', guardianId: guardian.id, guardianName: '', guardianPhone: '' }))
    if (created) setCreatedGuardian(guardian)
    setDuplicate(null); setErrors({}); setSubmitError('')
  }
  async function submit(event) {
    event.preventDefault()
    if (savingRef.current || !available) return
    savingRef.current = true; setSaving(true); setSubmitError(''); setDuplicate(null)
    try {
      const result = await onSave(form, (guardian) => selectGuardian(guardian, true))
      setErrors(result.errors || {}); setSubmitError(result.error || '')
      setDuplicate(result.duplicateGuardian || null)
    } catch { setSubmitError('Data belum berhasil diproses. Periksa daftar sebelum mencoba menyimpan kembali.') }
    finally { savingRef.current = false; setSaving(false) }
  }
  return <form ref={formRef} onSubmit={submit} noValidate aria-busy={saving}>
    <StudentFormFields form={form} onChange={changeField} errors={errors} student={student} instruments={instruments} guardians={guardians} disabled={saving} />
    {createdGuardian && <p className="student-contact-info" role="status">Wali {createdGuardian.name} sudah dibuat dan tetap tersimpan, termasuk jika form siswa dibatalkan. UUID wali tersebut dipertahankan pada pilihan form; tidak ada penghapusan otomatis.</p>}
    {!student && <section className="schedule-detail-info student-add-info" aria-labelledby="student-add-info-title">
      <h3 id="student-add-info-title"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3><ul><li>Kontak digunakan untuk konfirmasi dan pengingat jadwal les.</li><li>Wali baru disimpan lebih dahulu. Jika penyimpanan siswa gagal, wali yang sudah dibuat tetap tersedia dan dapat digunakan kembali.</li></ul>
    </section>}
    <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Data belum disimpan. Periksa isian yang ditandai.' : '')}</p>
    {duplicate && <div className="student-contact-info"><p>{duplicate.name} — {duplicate.whatsapp}. Pastikan ini wali yang dimaksud sebelum menggunakannya.</p>
      <Button className="schedule-cancel" onClick={() => selectGuardian(duplicate)}>Gunakan Wali Ini</Button></div>}
    <p className="sr-only" role="status">{saving ? 'Sedang menyimpan data siswa dan memeriksa relasi wali. Mohon tunggu.' : ''}</p>
    <footer className={`schedule-dialog-footer ${student ? 'student-edit-footer' : 'student-add-footer'}`}>
      <DialogClose asChild><Button className="schedule-cancel" disabled={saving}>Batal</Button></DialogClose>
      <Button type="submit" className="schedule-save" loading={saving} disabled={!available} loadingText={student ? 'Menyimpan Perubahan...' : 'Menyimpan...'}>{student ? 'Simpan Perubahan' : 'Simpan'}</Button>
    </footer>
  </form>
}
