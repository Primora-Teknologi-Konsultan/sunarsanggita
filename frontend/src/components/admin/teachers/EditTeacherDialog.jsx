import { useEffect, useRef, useState } from 'react'
import { IdCard, Pencil } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { teacherToApiForm } from '@/services/teachers'
import TeacherFormFields from './TeacherFormFields'
import TeacherCatalogState from './TeacherCatalogState'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import '../schedules/addScheduleDialog.css'
import '../students/addStudentDialog.css'
import '../students/editStudentDialog.css'
import './editTeacherDialog.css'

function EditForm({ teacher, instruments, studios, onSave, savingRef }) {
  const [form, setForm] = useState(() => teacherToApiForm(teacher))
  const [errors, setErrors] = useState({}), [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)
  const formRef = useRef(null)
  const ready = instruments.status === 'success' && studios.status === 'success'
  const catalogs = { instruments: instruments.data || [], studios: studios.data || [] }
  useEffect(() => { formRef.current?.elements.namedItem('name')?.focus() }, [])
  useEffect(() => { const key = Object.keys(errors)[0]; if (key) formRef.current?.elements.namedItem(key)?.focus() }, [errors])
  function changeField(name, value) { setForm((previous) => ({ ...previous, [name]: value })); setErrors({}); setSubmitError('') }
  async function submit(event) {
    event.preventDefault()
    if (savingRef.current || !ready) return
    savingRef.current = true; setSaving(true)
    try {
      const result = await onSave(teacher, form)
      if (result.error || result.errors) { setErrors(result.errors || {}); setSubmitError(result.error || '') }
    } finally { savingRef.current = false; setSaving(false) }
  }
  return <>
    <TeacherCatalogState instruments={instruments} studios={studios} />
    <form ref={formRef} onSubmit={submit} noValidate aria-busy={saving}>
      <div className="schedule-dialog-fields"><div className="schedule-form-field"><label htmlFor="edit-teacher-account">Kode Pengajar</label>
        <div className="student-form-input"><span className="schedule-form-icon"><IdCard size={20} aria-hidden="true" /></span>
          <Input id="edit-teacher-account" readOnly value={teacher.teacherCode} aria-describedby="edit-teacher-id-help" />
        </div><p className="teacher-id-help" id="edit-teacher-id-help">Kode Pengajar tidak dapat diubah.</p>
      </div>
      <TeacherFormFields form={form} errors={errors} onChange={changeField} catalogs={catalogs} teacher={teacher} disabled={saving || !ready} /></div>
      <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Perubahan belum disimpan. Periksa isian yang ditandai.' : '')}</p>
      <p className="sr-only" role="status">{saving ? 'Sedang menyimpan perubahan Pengajar. Mohon tunggu.' : ''}</p>
      <footer className="schedule-dialog-footer teacher-edit-footer"><DialogClose asChild><Button className="schedule-cancel" disabled={saving}>Batal</Button></DialogClose><Button type="submit" className="schedule-save" disabled={!ready} loading={saving} loadingText="Menyimpan Perubahan...">Simpan Perubahan</Button></footer>
    </form>
  </>
}

export default function EditTeacherDialog({ teacher, request, instruments, studios, onSave, onOpenChange, returnFocusRef, fallbackFocusRef }) {
  const savingRef = useRef(false)
  return <Dialog open onOpenChange={(open) => { if (!savingRef.current) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog edit-teacher-dialog" closeLabel="Tutup modal Edit Pengajar"
      onCloseAutoFocus={(event) => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}
      onInteractOutside={(event) => { if (savingRef.current || event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Pencil size={44} strokeWidth={1.4} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Edit Pengajar</DialogTitle><DialogDescription className="schedule-dialog-description">Ubah informasi data pengajar</DialogDescription></div>
      </header>
      {teacher ? <EditForm teacher={teacher} instruments={instruments} studios={studios} onSave={onSave} savingRef={savingRef} /> : <><StudioRequestState request={request} label="pengajar" /><footer className="schedule-dialog-footer"><DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose></footer></>}
    </DialogContent>
  </Dialog>
}
