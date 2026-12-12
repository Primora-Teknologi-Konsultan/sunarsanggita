import { useEffect, useRef, useState } from 'react'
import { Info, MapPinPlus } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import StudioFormFields from './StudioFormFields'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import '../students/addStudentDialog.css'
import './addStudioDialog.css'

export default function AddStudioDialog({ onSave, onOpenChange, returnFocusRef, branchNotice, saveBlocked }) {
  const [form, setForm] = useState({ name: '', location: '', maxCapacity: '' })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)
  const formRef = useRef(null)
  const savingRef = useRef(false)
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
    if (savingRef.current || saveBlocked) return
    savingRef.current = true; setSaving(true)
    try {
      const result = await onSave(form)
      if (result.errors || result.error) { setErrors(result.errors || {}); setSubmitError(result.error || '') }
    } finally { savingRef.current = false; setSaving(false) }
  }
  return <Dialog open onOpenChange={(open) => { if (!savingRef.current) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog add-student-dialog" closeLabel="Tutup modal Tambah Studio"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}
      onInteractOutside={(event) => { if (savingRef.current || event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><MapPinPlus size={46} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Tambah Studio</DialogTitle><DialogDescription className="schedule-dialog-description">Masukkan informasi studio baru</DialogDescription></div>
      </header>
      <form ref={formRef} onSubmit={submit} noValidate aria-busy={saving}>
        <StudioFormFields form={form} errors={errors} onChange={changeField} disabled={saving} />
        <section className="schedule-detail-info student-add-info" aria-labelledby="studio-add-info"><h3 id="studio-add-info"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
          <ul><li>Kapasitas maksimal digunakan untuk membatasi jumlah siswa dalam setiap slot waktu.</li><li>Penempatan studio pada Data Pengajar masih menggunakan simulasi dan belum terintegrasi dengan API.</li></ul>
          <p id="studio-branch-notice" role="status">{branchNotice}</p>
        </section>
        <p className="schedule-form-error" role="alert">{submitError || (Object.keys(errors).length ? 'Data belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <p className="sr-only" role="status">{saving ? 'Sedang menyimpan data studio. Mohon tunggu.' : ''}</p>
        <footer className="schedule-dialog-footer student-add-footer"><DialogClose asChild><Button className="schedule-cancel" disabled={saving}>Batal</Button></DialogClose><Button type="submit" className="schedule-save" loading={saving} loadingText="Menyimpan..." disabled={saveBlocked} aria-describedby="studio-branch-notice">Simpan</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
