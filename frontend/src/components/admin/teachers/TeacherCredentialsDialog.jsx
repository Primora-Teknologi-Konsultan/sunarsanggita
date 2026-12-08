import { useEffect, useRef, useState } from 'react'
import { IdCard } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import '../schedules/addScheduleDialog.css'
import '../schedules/detailScheduleDialog.css'
import './teacherCredentialsDialog.css'

export default function TeacherCredentialsDialog({ credentials, onOpenChange, returnFocusRef }) {
  const heading = useRef(null), mounted = useRef(true), copyingRef = useRef(false)
  const [copying, setCopying] = useState(null), [message, setMessage] = useState('')
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  async function copy(kind) {
    if (copyingRef.current) return
    const text = kind === 'code' ? credentials.teacherCode : credentials.initialPin
    if (!text) return
    copyingRef.current = true; setCopying(kind); setMessage('')
    try {
      if (!navigator.clipboard?.writeText) { setMessage('Browser tidak mendukung penyalinan. Pilih teks dan salin secara manual.'); return }
      await navigator.clipboard.writeText(text)
      if (mounted.current) setMessage(kind === 'code' ? 'Kode Pengajar berhasil disalin.' : 'PIN awal berhasil disalin.')
    } catch {
      if (mounted.current) setMessage('Penyalinan belum berhasil. Izinkan akses papan klip atau salin teks secara manual.')
    } finally {
      copyingRef.current = false
      if (mounted.current) setCopying(null)
    }
  }
  return <Dialog open onOpenChange={onOpenChange}>
    <DialogContent className="add-schedule-dialog teacher-credentials-dialog" closeLabel="Tutup dialog kredensial Pengajar"
      onOpenAutoFocus={(event) => { event.preventDefault(); heading.current?.focus() }}
      onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusRef.current?.focus() }}>
      <header className="schedule-dialog-header"><span className="schedule-dialog-header-icon"><IdCard size={44} aria-hidden="true" /></span>
        <div><DialogTitle ref={heading} tabIndex={-1} className="schedule-dialog-title">Kode dan PIN Awal Pengajar</DialogTitle>
          <DialogDescription className="schedule-dialog-description">Catat atau berikan kredensial ini secara aman kepada Pengajar sebelum menutup dialog. PIN awal hanya ditampilkan dari respons pembuatan akun.</DialogDescription></div>
      </header>
      <dl className="credential-details">
        <div><dt>Nama Pengajar</dt><dd>{credentials.name}</dd></div>
        <div><dt>Kode Pengajar</dt><dd data-credential="code">{credentials.teacherCode || 'Tidak tersedia pada respons server.'}</dd></div>
        <div><dt>PIN Awal</dt><dd data-credential="pin">{credentials.initialPin || 'Tidak tersedia pada respons server.'}</dd></div>
      </dl>
      {(!credentials.initialPin || !credentials.teacherCode) && <p role="alert" className="schedule-form-error">Akun sudah dibuat, tetapi kode atau PIN awal belum lengkap. Jangan ulangi pembuatan akun. Hubungi tim backend untuk penanganan kredensial.</p>}
      <p className="teacher-id-help">Kode Pengajar dan PIN enam digit digunakan pada halaman Masuk sebagai Pengajar. PIN tidak ditampilkan kembali pada daftar atau detail Pengajar.</p>
      <div className="credential-copy-actions"><Button className="schedule-cancel" onClick={() => copy('code')} loading={copying === 'code'} loadingText="Menyalin..." disabled={Boolean(copying) || !credentials.teacherCode}>Salin Kode Pengajar</Button>
        <Button className="schedule-cancel" onClick={() => copy('pin')} loading={copying === 'pin'} loadingText="Menyalin..." disabled={Boolean(copying) || !credentials.initialPin}>Salin PIN</Button></div>
      <p className="teacher-id-help" role="status">{message}</p>
      <footer className="schedule-dialog-footer"><DialogClose asChild><Button className="schedule-save">Sudah Dicatat, Tutup</Button></DialogClose></footer>
    </DialogContent>
  </Dialog>
}
