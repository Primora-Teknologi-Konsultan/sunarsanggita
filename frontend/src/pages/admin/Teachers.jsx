import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Plus, Search, Users } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import StatCard from '@/components/admin/StatCard'
import TeacherTable from '@/components/admin/teachers/TeacherTable'
import AddTeacherDialog from '@/components/admin/teachers/AddTeacherDialog'
import TeacherRecordDialog from '@/components/admin/teachers/TeacherRecordDialog'
import TeacherCredentialsDialog from '@/components/admin/teachers/TeacherCredentialsDialog'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { SkeletonTable } from '@/components/common/DataLoadingBoundary'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAdminData } from '@/hooks/useAdminData'
import { useApiResource } from '@/hooks/useApiResource'
import { getInstruments } from '@/services/catalogs'
import { getStudios } from '@/services/studios'
import { createTeacher, getTeachers, updateTeacher, validateApiTeacher, teacherApiError } from '@/services/teachers'
import { paginateItems } from '@/utils/pagination'
import { filterTeachers } from '@/utils/teachers'
import './teachers.css'

export default function Teachers() {
  const { today } = useAdminData()
  const list = useApiResource(getTeachers, teacherApiError)
  const instruments = useApiResource(getInstruments)
  const studios = useApiResource(getStudios)
  const [credentials, setCredentials] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pendingAction, setPendingAction] = useState(null)
  const addButtonRef = useRef(null), detailTriggerRef = useRef(null), mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    document.title = 'Data Pengajar | Sunar Sanggita Music'
    // State kredensial lokal ikut dilepas ketika route/logout meng-unmount halaman.
    return () => { mounted.current = false }
  }, [])
  const catalogsReady = instruments.status === 'success' && studios.status === 'success'
  const catalogs = { instruments: instruments.data || [], studios: studios.data || [] }
  function applySaved(teacher) {
    list.accept((previous) => [...(previous || []).filter((row) => row.id !== teacher.id), teacher].sort((a, b) => a.name.localeCompare(b.name, 'id-ID')))
    setSearch(teacher.name); setPage(1); setAddOpen(false); setPendingAction(null)
    void list.load({ keepData: true })
  }
  async function saveTeacher(form) {
    if (!catalogsReady) return { error: 'Muat katalog Instrumen dan Studio sebelum menyimpan.' }
    const errors = validateApiTeacher(form, catalogs)
    if (Object.keys(errors).length) return { errors }
    try {
      const result = await createTeacher(form)
      if (mounted.current) {
        if (result.teacher) applySaved(result.teacher)
        else { setAddOpen(false); void list.load({ keepData: true }) }
        setCredentials(result.credentials)
        if (result.teacher && result.credentials.teacherCode && result.credentials.initialPin) toast.success('Pengajar berhasil ditambahkan!', { description: 'Data pengajar disimpan. Catat kredensial pada dialog yang tersedia.' })
        else toast.warning('Akun Pengajar dibuat, respons belum lengkap', { description: 'Jangan ulangi pembuatan akun. Catat informasi yang tersedia dan hubungi tim backend.' })
      }
      return { teacher: result.teacher }
    } catch (error) {
      const result = teacherApiError(error, true)
      if (mounted.current) toast.error('Gagal menambahkan pengajar', { description: result.error })
      return result
    }
  }
  async function updateTeacherData(original, form) {
    if (!catalogsReady) return { error: 'Muat katalog Instrumen dan Studio sebelum menyimpan.' }
    const errors = validateApiTeacher(form, catalogs, original)
    if (Object.keys(errors).length) return { errors }
    try {
      const result = await updateTeacher(original, form)
      if (mounted.current) {
        if (result.unchanged) { setPendingAction(null); toast.info('Tidak ada perubahan data Pengajar.') }
        else { applySaved(result.teacher); toast.success('Data pengajar berhasil diperbarui!', { description: 'Perubahan informasi pengajar berhasil disimpan.' }) }
      }
      return result
    } catch (error) {
      const result = teacherApiError(error, true)
      if (mounted.current) toast.error('Gagal memperbarui data pengajar', { description: result.error })
      return result
    }
  }
  function recordChanged(teacherId, updated) {
    list.accept(previous => (previous || []).flatMap(row => row.id === teacherId ? (updated ? [updated] : []) : [row]))
    void list.load({ keepData: true })
    toast.success(updated ? (updated.isActive && updated.userIsActive ? 'Pengajar berhasil diaktifkan kembali.' : 'Pengajar berhasil dinonaktifkan.') : 'Data dan akun Pengajar berhasil dihapus permanen.')
  }
  const teachers = list.data || []
  const pagination = paginateItems(filterTeachers(teachers, search), page, 10)
  function handleAction(type, teacherId, trigger) { detailTriggerRef.current = trigger; setPendingAction({ type, teacherId }) }
  return <div className="teachers-page">
    <AdminHeader today={today} title="Data Pengajar" breadcrumb="Data Pengajar" subtitle="Kelola informasi pengajar, instrumen yang diajarkan, dan kontak pengajar Sunar Sanggita." />
    <div className="teacher-stat"><StatCard icon={Users} value={list.data ? teachers.length : '—'} label="Total Pengajar" tone="indigo" /></div>
    <section className="teacher-card" aria-labelledby="teacher-list-title" aria-busy={list.status === 'loading'}>
      <header className="teacher-list-header"><h2 id="teacher-list-title">Daftar Pengajar</h2>
        <div className="teacher-toolbar">
          <div className="teacher-search"><label className="sr-only" htmlFor="teacher-search">Cari nama pengajar</label><Search size={18} aria-hidden="true" />
            <Input id="teacher-search" type="search" placeholder="Cari nama pengajar..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
          </div>
          <Button ref={addButtonRef} className="teacher-add" aria-haspopup="dialog" onClick={() => { setPendingAction(null); setAddOpen(true) }}><Plus size={19} aria-hidden="true" />Tambah Pengajar</Button>
        </div>
      </header>
      <StudioRequestState request={list} label="pengajar" onRetry={() => list.load({ keepData: Boolean(list.data) })} />
      {!list.data && list.status === 'loading' && <SkeletonTable columns={8} rows={6} />}
      {list.data && <TeacherTable pagination={pagination} onPageChange={setPage} onAction={handleAction} emptyMessage={!teachers.length ? 'Belum ada pengajar yang terdaftar.' : undefined} />}
    </section>
    {addOpen && <AddTeacherDialog onOpenChange={setAddOpen} onSave={saveTeacher} returnFocusRef={addButtonRef} instruments={instruments} studios={studios} />}
    {pendingAction && <TeacherRecordDialog key={pendingAction.teacherId} {...pendingAction} instruments={instruments} studios={studios}
      onSave={updateTeacherData} onRecordChanged={recordChanged} returnFocusRef={detailTriggerRef} fallbackFocusRef={addButtonRef} onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
    {credentials && <TeacherCredentialsDialog credentials={credentials} onOpenChange={(open) => { if (!open) setCredentials(null) }} returnFocusRef={addButtonRef} />}
  </div>
}
