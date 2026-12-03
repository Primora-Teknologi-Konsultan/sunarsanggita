import { useEffect, useRef, useState } from 'react'
import { Info, Pencil } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { studioToEditForm } from '@/utils/editStudio'
import StudioFormFields from './StudioFormFields'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import '../students/addStudentDialog.css'
import './addStudioDialog.css'

export default function EditStudioDialog({ studio, onSave, onOpenChange, returnFocusRef, fallbackFocusRef }) {
  const [form, setForm] = useState(() => studioToEditForm(studio))
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const formRef = useRef(null)
  const savingRef = useRef(false)
  useEffect(() => {
    const key = Object.keys(errors)[0]
    if (key) formRef.current?.elements.namedItem(key)?.focus()
  }, [errors])
  function changeField(name, value) {
    setForm((previous) => ({ ...previous, [name]: value }))
    setErrors({})
    setSubmitError('')
  }
  function submit(event) {
    event.preventDefault()
    if (savingRef.current) return
    savingRef.current = true
    const result = onSave(studio.id, form)
    if (result.errors || result.error) {
      savingRef.current = false
      setErrors(result.errors || {})
      setSubmitError(result.error || '')
    }
  }
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog add-student-dialog" closeLabel="Tutup modal Edit Studio"
      onCloseAutoFocus={(event) => { event.preventDefault(); (returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current)?.focus() }}
      onInteractOutside={(event) => { if (event.target.closest?.('[data-sonner-toaster]')) event.preventDefault() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><Pencil size={44} strokeWidth={1.4} aria-hidden="true" /></span>
        <div><DialogTitle className="schedule-dialog-title">Edit Studio</DialogTitle><DialogDescription className="schedule-dialog-description">Ubah informasi data studio</DialogDescription></div>
      </header>
      <form ref={formRef} noValidate onSubmit={submit}>
        <StudioFormFields form={form} errors={errors} onChange={changeField} />
        <section className="schedule-detail-info student-add-info" aria-labelledby="studio-edit-info"><h3 id="studio-edit-info"><Info size={21} aria-hidden="true" />Informasi Tambahan</h3>
          <ul><li>Perubahan kapasitas maksimal akan memengaruhi validasi penambahan dan perubahan jadwal les.</li><li>Pengurangan kapasitas tidak boleh lebih kecil dari jumlah siswa yang sudah terjadwal pada suatu slot aktif atau mendatang.</li></ul>
        </section>
        <p role="alert" className="schedule-form-error">{submitError || (Object.keys(errors).length ? 'Perubahan belum disimpan. Periksa isian yang ditandai.' : '')}</p>
        <footer className="schedule-dialog-footer student-add-footer"><DialogClose asChild><Button className="schedule-cancel">Batal</Button></DialogClose><Button type="submit" className="schedule-save">Simpan Perubahan</Button></footer>
      </form>
    </DialogContent>
  </Dialog>
}
