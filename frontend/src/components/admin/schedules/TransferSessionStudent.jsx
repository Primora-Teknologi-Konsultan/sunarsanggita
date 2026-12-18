import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRightLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import { useApiResource } from '@/hooks/useApiResource'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { formatScheduleDate, shiftScheduleDate } from '@/utils/scheduleDates'
import { getTransferContext, transferRange, transferTargetError, previewTransferCapacity, transferStudent, transferFailure, inspectTransfer, transferLock } from '@/services/scheduleTransfers'
import ScheduleDateField from './ScheduleDateField'
import ScheduleFormField from './ScheduleFormField'
import './transferSessionStudent.css'

export function TransferSessionSummary({ slot }) {
  return <dl className="schedule-transfer-summary">
    <div><dt>Waktu</dt><dd>{formatScheduleDate(slot.date)}, {slot.startTime}–{slot.endDate !== slot.date ? formatScheduleDate(slot.endDate) + ' ' : ''}{slot.endTime} WITA</dd></div>
    <div><dt>Pengajar</dt><dd>{slot.teacher}</dd></div><div><dt>Instrumen</dt><dd>{slot.instrument}</dd></div>
    <div><dt>Lokasi</dt><dd>{slot.locationType === 'visit' ? 'Visit — ' + slot.visitAddress : slot.studio}{slot.locationNotes && <span> — {slot.locationNotes}</span>}</dd></div>
    <div><dt>Tempat tersedia</dt><dd>{slot.classRemaining} dari {slot.classCapacity} tempat</dd></div>
  </dl>
}
export default function TransferSessionStudent({ schedule, enrollmentId, reader, onBusyChange, onChanged }) {
  const [first, setFirst] = useState(schedule.date), [last, setLast] = useState(shiftScheduleDate(schedule.date, 7))
  const [targetId, setTargetId] = useState(''), [reason, setReason] = useState(''), [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [locked, setLocked] = useState(() => Boolean(transferLock(enrollmentId)))
  const [inspection, setInspection] = useState(''), [refresh, setRefresh] = useState(0)
  const pending = useRef(false), heading = useRef(null), reviewHeading = useRef(null)
  const fetchContext = useCallback(options => getTransferContext(enrollmentId, schedule.scheduleId, options), [enrollmentId, schedule.scheduleId])
  const context = useApiResource(fetchContext, transferFailure)
  const fetchList = useCallback(options => reader.metadata(transferRange(first, last), { ...options, fresh: refresh > 0 }), [reader, first, last, refresh])
  const list = useApiResource(fetchList, transferFailure)
  const fetchTarget = useCallback(async options => {
    if (!targetId || !context.data) return null
    const target = await reader.detail(targetId, { ...options, fresh: refresh > 0 })
    const problem = transferTargetError(target, context.data.source, context.data.student)
    if (problem) throw new Error(problem)
    const capacity = await previewTransferCapacity(reader, context.data.source, target, { ...options, fresh: refresh > 0 })
    return { target, capacity }
  }, [targetId, context.data, reader, refresh])
  const destination = useApiResource(fetchTarget, transferFailure)
  useEffect(() => { heading.current?.focus() }, [])
  useEffect(() => { if (review) reviewHeading.current?.focus() }, [review])
  const choices = context.data && list.status === 'success' ? list.data.filter(row => !transferTargetError(row, context.data.source, context.data.student)).sort((a,b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)) : []
  const chosen = destination.data?.target.scheduleId === targetId && choices.some(row => row.scheduleId === targetId) && list.status === 'success' && context.status === 'success' && destination.status === 'success'
  const valid = chosen && destination.data.capacity.available && reason.trim().length >= 1 && reason.trim().length <= 1000
  function changeDates(name, value) {
    if (busy || locked) return
    if (name === 'transferFirst') setFirst(value); else setLast(value)
    setTargetId(''); setReview(false); setError('')
  }
  function chooseTarget(name, value) { if (busy || locked) return; setTargetId(value); setReview(false); setError(''); setInspection('') }
  async function run(operation) {
    if (pending.current) return
    pending.current = true; setBusy(true); onBusyChange(true)
    try { await operation() } catch (failure) { setError(transferFailure(failure).error) }
    finally { pending.current = false; setBusy(false); onBusyChange(false) }
  }
  function submit(event) {
    event.preventDefault()
    if (busy || locked || pending.current) return
    if (!valid) { setError('Pilih sesi tujuan yang tersedia dan isi alasan pemindahan.'); return }
    if (!review) { setReview(true); setError(''); return }
    void run(async () => {
      setError('')
      const result = await transferStudent(context.data, destination.data.target, reason)
      if (result.saved) {
        setLocked(true)
        try { await onChanged({ ...result.saved, target: destination.data.target, student: context.data.student.name }) }
        catch { setError('Siswa berhasil dipindahkan, tetapi tampilan belum diperbarui. Muat ulang Detail dan daftar jadwal. Jangan pindahkan ulang.') }
      } else {
        setError(result.error)
        if (result.uncertain) setLocked(true)
        if (result.stale) setReview(false)
      }
    })
  }
  function inspect() {
    if (!context.data || !targetId) return
    void run(async () => {
      const result = await inspectTransfer(context.data, targetId)
      setInspection(result.message)
      reader.clear()
    })
  }
  function reload() {
    if (busy || locked) return
    setReview(false); setTargetId(''); setError(''); reader.clear(); setRefresh(value => value + 1); void context.load()
  }
  return <section className="schedule-enrollment-form schedule-transfer-form" aria-labelledby="transfer-student-title" aria-busy={busy}>
    <h3 id="transfer-student-title" ref={heading} tabIndex={-1}><ArrowRightLeft size={20} aria-hidden="true" />Pindahkan Siswa</h3>
    <p>Perpindahan hanya berlaku untuk siswa ini.</p>
    <StudioRequestState request={context} label="data siswa yang akan dipindahkan" />
    {context.data && <><p><strong>Siswa: {context.data.student.name}</strong></p>
      <details><summary>Lihat sesi asal</summary><TransferSessionSummary slot={context.data.source} /></details>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy || locked} hidden={review} className="schedule-transfer-fields">
          <legend className="sr-only">Sesi tujuan dan alasan pemindahan</legend>
          <div className="schedule-transfer-dates">
            <ScheduleDateField name="transferFirst" label="Cari dari Tanggal" value={first} onChange={changeDates} disabled={busy || locked || review} />
            <ScheduleDateField name="transferLast" label="Sampai Tanggal" value={last} onChange={changeDates} disabled={busy || locked || review} />
          </div>
          <p className="schedule-field-help">Ubah periode untuk mencari sesi lain. Waktu WITA.</p>
          <StudioRequestState request={list} label="pilihan sesi tujuan" />
          {list.status === 'success' && context.status === 'success' && !choices.length && <p role="status">Belum ada sesi tujuan yang tersedia pada periode ini.</p>}
          <ScheduleFormField name="transferTargetId" label="Sesi Tujuan" placeholder="Pilih sesi tujuan" value={targetId} searchable options={choices.map(slot => ({ value: slot.scheduleId, label: formatScheduleDate(slot.date) + ', ' + slot.startTime + ' WITA — ' + slot.teacher + ' — ' + (slot.locationType === 'visit' ? 'Visit: ' + slot.visitAddress : slot.studio) + ' — ' + slot.classRemaining + ' tempat' }))} onChange={chooseTarget} disabled={busy || locked || review || list.status !== 'success' || context.status !== 'success'} />
          {targetId && <StudioRequestState request={destination} label="detail dan ketersediaan sesi tujuan" />}
          {chosen && <div className="schedule-transfer-info">
            <h4>Sesi Tujuan</h4><TransferSessionSummary slot={destination.data.target} />
            {destination.data.capacity.visit ? <p>Visit tidak memakai kapasitas Studio.</p> : <><p role="status">{destination.data.capacity.available ? 'Tersedia tempat untuk siswa ini sepanjang sesi.' : 'Studio tujuan penuh pada sebagian waktu sesi. Pilih sesi lain.'}</p>
              <p>Tempat tersedia paling sedikit: {destination.data.capacity.remaining}, setelah perpindahan, selama seluruh sesi. Ketersediaan dapat berubah.</p></>}
            <p>Ketersediaan diperiksa kembali saat menyimpan.</p>
          </div>}
          <label htmlFor="transfer-reason">Alasan Pemindahan <span aria-hidden="true">*</span></label>
          <textarea id="transfer-reason" name="transferReason" required maxLength={1000} value={reason} disabled={busy || locked || review} onChange={event => { setReason(event.target.value); setReview(false); setError('') }} aria-describedby="transfer-reason-help" />
          <p id="transfer-reason-help" className="schedule-field-help">Isi alasan singkat, maksimal 1.000 karakter.</p>
        </fieldset>
        {review && <div className="schedule-transfer-confirm" role="region" aria-labelledby="transfer-review-title">
          <h4 id="transfer-review-title" ref={reviewHeading} tabIndex={-1}>Konfirmasi Pemindahan</h4>
          <p>Pindahkan <strong>{context.data.student.name}</strong> ke sesi berikut?</p><TransferSessionSummary slot={destination.data.target} />
          <p>Alasan: {reason.trim()}</p><p>Peserta lain tetap. Perpindahan hanya untuk pertemuan ini.</p>
        </div>}
        {error && <p className="schedule-form-error" role="alert">{error}</p>}
        {inspection && <p role="status">{inspection}</p>}
        {locked ? <><p role="status">Penyimpanan ulang dikunci. Periksa kedua sesi sebelum melanjutkan.</p><Button type="button" variant="outline" className="schedule-cancel" disabled={busy || !targetId} onClick={inspect}>{busy ? 'Memeriksa...' : 'Periksa Hasil Pemindahan'}</Button></> :
          <div className="schedule-transfer-actions">
            {review ? <Button type="button" variant="outline" className="schedule-cancel" disabled={busy} onClick={() => setReview(false)}>Kembali ke Pilihan</Button> : <Button type="button" variant="outline" className="schedule-cancel" disabled={busy} onClick={reload}>Muat Ulang Pilihan</Button>}
            <Button type="submit" variant="default" className="schedule-save" disabled={busy || !valid}>{busy && <LoadingSpinner />}{busy ? 'Memindahkan...' : review ? 'Konfirmasi Pemindahan' : 'Tinjau Pemindahan'}</Button>
          </div>}
        {busy && <p role="status">Sedang memindahkan siswa. Mohon tunggu.</p>}
      </form></>}
    {!context.data && locked && <p role="status">Pemindahan sebelumnya telah diproses atau belum dapat dipastikan. Periksa Detail dan riwayat kedua sesi. Jangan pindahkan ulang.</p>}
  </section>
}
