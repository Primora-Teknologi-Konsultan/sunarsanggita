import { useEffect, useRef, useState } from 'react'
import { Info, UserRoundPlus } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import TeacherFormFields from './TeacherFormFields'
import TeacherCatalogState from './TeacherCatalogState'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import '../students/addStudentDialog.css'

export default function AddTeacherDialog({ onSave, onOpenChange, returnFocusRef, instruments, studios }) {
  const [form, setForm] = useState({ name: '', instruments: [], studios: [], phone: '' })
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)
  const formRef = useRef(null), savingRef = useRef(false)
  const ready = instruments.status === 'success' && studios.status === 'success'
  const catalogs = { instruments: instruments.data || [], studios: studios.data || [] }
  const available = ready && catalogs.instruments.some((row) => row.isActive) && catalogs.studios.some((row) => row.isActive)
  useEffect(() => { const key = Object.keys(errors)[0]; if (key) formRef.current?.elements.namedItem(key)?.focus() }, [errors])
  function changeField(name, value) { setForm((previous) => ({ ...previous, [name]: value })); setErrors({}); setSubmitError('') }
  async function submit(event) {
    event.preventDefault()
    if (savingRef.current || !available) return
    savingRef.current = true; setSaving(true)
    try {
      const result = await onSave(form)
      if (result.error || result.errors) { setErrors(result.errors || {}); setSubmitError(result.error || '') }
    } finally { savingRef.current = false; setSaving(false) }
  }
  return <Dialog open onOpenChange={(open) => { if (!savingRef.current) onOpenChange(open) }}>
    <DialogContent className="add-schedule-dialog add-student-dialog" closeLabel="Tutup modal Tambah Pengajar"
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}
      onInteractOutside={(event) => { if (savingRef.current || event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><UserRoundPlus size={46} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Tambah Pengajar</DialogTitle><DialogDescription className="schedule-dialog-description">Masukkan informasi pengajar baru</DialogDescription></div>
      </header>
      <TeacherCatalogState instruments={instruments} studios={studios} />
      <form ref={formRef} onSubmit={submit} noValidate aria-busy={saving}>
        <TeacherFormFields form={form} errors={errors} onChange={changeField} catalogs={catalogs} disabled={saving || !ready} />
        <section className="schedule-detail-info student-add-info" aria-labelledby="teacher-add-info"><h3 id="teacher-add-info"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
          <ul><li>Kode Pengajar dan PIN awal dibuat oleh server setelah data disimpan.</li><li>Catat kredensial pada dialog berikutnya dan berikan secara aman kepada Pengajar. Tidak ada pesan WhatsApp yang dikirim otomatis.</li></ul>
        </section>
        <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Data belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <p className="sr-only" role="status">{saving ? 'Sedang menyimpan data Pengajar. Mohon tunggu.' : ''}</p>
        <footer className="schedule-dialog-footer student-add-footer"><DialogClose asChild><Button className="schedule-cancel" disabled={saving}>Batal</Button></DialogClose><Button type="submit" className="schedule-save" disabled={!available} loading={saving} loadingText="Menyimpan...">Simpan</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
