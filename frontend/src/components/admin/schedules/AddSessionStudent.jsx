import SelectControl from '@/components/ui/select-control'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useApiResource } from '@/hooks/useApiResource'
import { getStudents, studentApiError } from '@/services/students'
import { addStudentToSchedule, canEnrollStudent, enrollmentError, inspectEnrollment } from '@/services/scheduleEnrollments'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'

export default function AddSessionStudent({ schedule, onChanged, onBusyChange }) {
  const students = useApiResource(getStudents, studentApiError)
  const [studentId, setStudentId] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const [uncertain, setUncertain] = useState(false), [inspection, setInspection] = useState(null)
  const pending = useRef(false), inputRef = useRef(null)
  const options = (students.data || []).filter((row) => canEnrollStudent(row, schedule)).sort((a, b) => Number(b.primaryInstrumentId === schedule.instrumentId) - Number(a.primaryInstrumentId === schedule.instrumentId) || a.name.localeCompare(b.name, 'id-ID'))
  const selected = options.some((row) => row.id === studentId)
  const available = schedule.status === 'DIBUKA' && schedule.classRemaining > 0
  async function run(operation) {
    if (pending.current) return
    pending.current = true; setBusy(true); onBusyChange(true)
    try { await operation() }
    catch (failure) { setError(enrollmentError(failure).error) }
    finally { pending.current = false; setBusy(false); onBusyChange(false) }
  }
  function submit(event) {
    event.preventDefault()
    if (!selected || !available || uncertain || students.status !== 'success') { if (!uncertain) { setError('Pilih siswa aktif yang sesuai dan pastikan sesi masih tersedia.'); inputRef.current?.focus() } return }
    void run(async () => {
      setError(''); setInspection(null)
      const result = await addStudentToSchedule(schedule, studentId)
      if (result.registered) { setStudentId(''); await onChanged(result); return }
      setError(result.error); setUncertain(Boolean(result.uncertain))
    })
  }
  function inspect() {
    void run(async () => {
      setInspection(null)
      const result = await inspectEnrollment(schedule.scheduleId, studentId)
      if (result.registered) { await onChanged({ registered: result.registered, observed: true }); return }
      setInspection(result)
    })
  }
  return <section className="schedule-enrollment-form" aria-labelledby="session-add-student-title" aria-busy={busy}>
    <h3 id="session-add-student-title">Tambah Siswa ke Sesi</h3>
    <p>{schedule.classUsed}/{schedule.classCapacity} siswa aktif terdaftar; sisa kapasitas kelas {schedule.classRemaining}. Satu tindakan menambah satu siswa pada sesi yang sama. Penyimpanan sesi awal dan siswa tambahan adalah transaksi terpisah.</p>
    <StudioRequestState request={students} label="pilihan siswa untuk sesi" />
    {!available && <p role="status">Pendaftaran tidak tersedia: sesi tidak dibuka atau kelas sudah penuh.</p>}
    {students.status === 'success' && !options.length && <p role="status">Tidak ada siswa Aktif yang sesuai dan belum terdaftar. Enrollment yang pernah dibatalkan tidak diaktifkan ulang melalui fitur ini.</p>}
    <form onSubmit={submit} noValidate>
      <label htmlFor="session-student-id">Siswa yang Ditambahkan</label>
      <SelectControl ref={inputRef} id="session-student-id" name="sessionStudentId" value={studentId} disabled={busy || uncertain || !available || students.status !== 'success'} required onChange={(event) => { setStudentId(event.target.value); setError(''); setInspection(null) }} aria-invalid={Boolean(error)} aria-describedby="session-enrollment-help session-enrollment-error">
        <option value="">Pilih siswa</option>{options.map((row) => <option key={row.id} value={row.id}>{row.name}{row.primaryInstrumentId !== schedule.instrumentId ? ' (instrumen sesi merupakan instrumen tambahan)' : ''}</option>)}
      </SelectControl>
      <p id="session-enrollment-help">{selected ? 1 : 0} siswa dipilih / {schedule.classRemaining} sisa tempat kelas. Instrumen sesi: {schedule.instrument}. Siswa harus Aktif dan memiliki instrumen tersebut. Instrumen utama siswa tidak diubah. Waktu, pengajar, lokasi, serta enrollment siswa lain tetap sama.</p>
      <p id="session-enrollment-error" className="schedule-form-error" role="alert">{error}</p>
      <p className="sr-only" role="status">{busy ? 'Sedang memeriksa atau mendaftarkan siswa. Mohon tunggu.' : ''}</p>
      {uncertain && <div className="schedule-uncertain-result"><p>Sesi sudah tersedia; jangan membuat sesi baru sebagai pengganti. Siswa lain yang telah terdaftar tetap tersimpan.</p><Button className="schedule-cancel" disabled={busy} onClick={inspect}>Periksa Status Pendaftaran</Button>
        {inspection && <><p role="status">GET terbaru belum menemukan siswa ini terdaftar. Ini hanya kondisi saat pemeriksaan, bukan bukti POST sebelumnya gagal. {inspection.canTry ? 'Anda dapat memilih percobaan ulang manual setelah memeriksa sesi.' : 'Sesi tidak lagi tersedia untuk penambahan. Muat ulang Detail.'}</p>{inspection.canTry && <Button className="schedule-cancel" disabled={busy} onClick={() => { setUncertain(false); setInspection(null); setError('Percobaan manual diizinkan setelah pemeriksaan GET. Tekan Tambah Siswa ke Sesi jika ingin melanjutkan.') }}>Izinkan Percobaan Ulang Manual</Button>}</>}
      </div>}
      <Button type="submit" className="schedule-save" loading={busy} loadingText="Memproses Pendaftaran..." disabled={!selected || !available || uncertain || students.status !== 'success'}>Tambah Siswa ke Sesi</Button>
    </form>
  </section>
}
