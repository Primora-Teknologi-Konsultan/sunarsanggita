import { useEffect, useRef, useState } from 'react'
import { GitBranch, Info, Lock, Pencil } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { studioToEditForm } from '@/utils/editStudio'
import StudioFormFields from './StudioFormFields'
import StudioRequestState from './StudioRequestState'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import '../students/addStudentDialog.css'
import './addStudioDialog.css'

function EditForm({ studio, onSave, savingRef }) {
  const [form, setForm] = useState(() => studioToEditForm(studio))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)
  const formRef = useRef(null)
  useEffect(() => { formRef.current?.elements.namedItem('name')?.focus() }, [])
  useEffect(() => {
    const key = Object.keys(errors)[0]
    if (key) formRef.current?.elements.namedItem(key)?.focus()
  }, [errors])
  function changeField(name, value) {
    setForm((previous) => ({ ...previous, [name]: value }))
    setErrors({}); setSubmitError('')
  }
  async function submit(event) {
    event.preventDefault()
    if (savingRef.current) return
    savingRef.current = true; setSaving(true)
    try {
      const result = await onSave(studio, form)
      if (result.errors || result.error) { setErrors(result.errors || {}); setSubmitError(result.error || '') }
    } finally { savingRef.current = false; setSaving(false) }
  }
  return <form ref={formRef} noValidate onSubmit={submit} aria-busy={saving}>
    <StudioFormFields form={form} errors={errors} onChange={changeField} disabled={saving}>
      <div className="schedule-form-field">
        <label htmlFor="edit-studio-branch">Cabang</label>
        <div className="student-form-input studio-branch-readonly">
          <span className="schedule-form-icon"><GitBranch size={20} aria-hidden="true" /></span>
          <input id="edit-studio-branch" value={studio.branchName || 'Tidak tersedia'} readOnly />
          <Lock className="studio-branch-lock" size={18} aria-hidden="true" />
        </div>
      </div>
    </StudioFormFields>
    <section className="schedule-detail-info student-add-info" aria-labelledby="studio-edit-info"><h3 id="studio-edit-info"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
      <ul><li>Perubahan kapasitas maksimal akan memengaruhi validasi penambahan dan perubahan jadwal les.</li><li>Pengurangan kapasitas mengikuti validasi slot yang sudah tersimpan pada backend.</li></ul>
    </section>
    <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Perubahan belum disimpan. Periksa isian yang ditandai.' : '')}</p>
    <p className="sr-only" role="status">{saving ? 'Sedang menyimpan perubahan studio. Mohon tunggu.' : ''}</p>
    <footer className="schedule-dialog-footer student-add-footer"><DialogClose asChild><Button className="schedule-cancel" disabled={saving}>Batal</Button></DialogClose><Button type="submit" className="schedule-save" loading={saving} loadingText="Menyimpan Perubahan...">Simpan Perubahan</Button></footer>
  </form>
}

export default function EditStudioDialog({ studio, request, onSave, onOpenChange, returnFocusRef, fallbackFocusRef }) {
  const savingRef = useRef(false)
  return <Dialog open onOpenChange={(open) => { if (!savingRef.current) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog add-student-dialog studio-form-dialog" closeLabel="Tutup modal Edit Studio"
      onCloseAutoFocus={(event) => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}
      onInteractOutside={(event) => { if (savingRef.current || event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Pencil size={44} strokeWidth={1.4} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Edit Studio</DialogTitle><DialogDescription className="schedule-dialog-description">Ubah informasi data studio</DialogDescription></div>
      </header>
      {studio ? <EditForm studio={studio} onSave={onSave} savingRef={savingRef} /> : <><StudioRequestState request={request} label="studio" /><footer className="schedule-dialog-footer"><DialogClose asChild><Button className="schedule-cancel">Tutup</Button></DialogClose></footer></>}
    </DialogContent>
  </Dialog>
}
