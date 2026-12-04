import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Plus, Search, Users } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import StatCard from '@/components/admin/StatCard'
import TeacherTable from '@/components/admin/teachers/TeacherTable'
import AddTeacherDialog from '@/components/admin/teachers/AddTeacherDialog'
import DetailTeacherDialog from '@/components/admin/teachers/DetailTeacherDialog'
import EditTeacherDialog from '@/components/admin/teachers/EditTeacherDialog'
import { editTeacher } from '@/utils/editTeacher'
import { prepareTeacher } from '@/utils/addTeacher'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAdminData } from '@/hooks/useAdminData'
import { paginateItems } from '@/utils/pagination'
import { filterTeachers } from '@/utils/teachers'
import './teachers.css'

export default function Teachers() {
  const { today, teachers, setTeachers, data, studios } = useAdminData()
  const [updateNotice, setUpdateNotice] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [savedId, setSavedId] = useState(null)
  const addButtonRef = useRef(null)
  const detailTriggerRef = useRef(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pendingAction, setPendingAction] = useState(null)
  useEffect(() => { document.title = 'Data Pengajar | Sunar Sanggita Music' }, [])
  useEffect(() => {
    if (savedId) toast.success('Pengajar berhasil ditambahkan!', { description: 'Data pengajar baru berhasil disimpan dan ID pengajar telah dibuat.', id: `teacher-saved-${savedId}` })
  }, [savedId])
  useEffect(() => {
    if (updateNotice) toast.success('Data pengajar berhasil diperbarui!', { description: 'Perubahan informasi pengajar berhasil disimpan.' })
  }, [updateNotice])
  function updateTeacher(id, form) {
    let result
    try {
      result = editTeacher(teachers, id, form, data.schedules, studios)
      if (result.errors) {
        if (result.reason === 'schedule-conflict') toast.warning('Perubahan tidak dapat disimpan', { description: 'Keahlian atau studio yang dihapus masih digunakan pada jadwal terkait.' })
        return result
      }
      if (result.error) throw new Error(result.error)
      setTeachers((previous) => previous.map((row) => row.id === id ? { ...row, ...result.teacher } : row))
    } catch {
      const error = 'Terjadi kesalahan. Silakan coba kembali.'
      toast.error('Gagal memperbarui data pengajar', { description: error })
      return { error }
    }
    setSearch(result.teacher.name)
    const visible = filterTeachers(result.teachers, result.teacher.name)
    setPage(Math.floor(visible.findIndex((row) => row.id === id) / 10) + 1)
    setPendingAction(null)
    setUpdateNotice({ id })
    return result
  }
  function saveTeacher(form) {
    let result
    try {
      result = prepareTeacher(form, teachers, undefined, studios)
      if (result.errors) return result
      setTeachers((previous) => [...previous, result.teacher])
    } catch {
      const error = 'Terjadi kesalahan. Silakan coba kembali.'
      toast.error('Gagal menambahkan pengajar', { description: error })
      return { error }
    }
    setSearch(result.teacher.name)
    setPage(Math.ceil((filterTeachers(teachers, result.teacher.name).length + 1) / 10))
    setAddOpen(false)
    setSavedId(result.teacher.id)
    return result
  }
  const pagination = paginateItems(filterTeachers(teachers, search), page, 10)
  const selected = teachers.find((teacher) => teacher.id === pendingAction?.teacherId)
  function handleAction(type, teacherId = null, trigger = null) {
    if (trigger) detailTriggerRef.current = trigger
    setPendingAction({ type, teacherId })
  }
  return <div className="teachers-page">
    <AdminHeader today={today} title="Data Pengajar" breadcrumb="Data Pengajar" subtitle="Kelola informasi pengajar, instrumen yang diajarkan, dan kontak pengajar Sunar Sanggita." />
    <div className="teacher-stat"><StatCard icon={Users} value={teachers.length} label="Total Pengajar" tone="indigo" /></div>
    <section className="teacher-card" aria-labelledby="teacher-list-title">
      <header className="teacher-list-header"><h2 id="teacher-list-title">Daftar Pengajar</h2>
        <div className="teacher-toolbar">
          <div className="teacher-search"><label className="sr-only" htmlFor="teacher-search">Cari nama pengajar</label><Search size={18} aria-hidden="true" />
            <Input id="teacher-search" type="search" placeholder="Cari nama pengajar..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
          </div>
          <Button ref={addButtonRef} className="teacher-add" aria-haspopup="dialog" onClick={() => { setPendingAction(null); setAddOpen(true) }}><Plus size={19} aria-hidden="true" />Tambah Pengajar</Button>
        </div>
      </header>
      <TeacherTable pagination={pagination} onPageChange={setPage} onAction={handleAction} />
    </section>
    {addOpen && <AddTeacherDialog onOpenChange={setAddOpen} onSave={saveTeacher} returnFocusRef={addButtonRef} />}
    {pendingAction?.type === 'detail' && selected && <DetailTeacherDialog teacher={selected} returnFocusRef={detailTriggerRef}
      onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
    {pendingAction?.type === 'edit' && selected && <EditTeacherDialog key={selected.id} teacher={selected} schedules={data.schedules}
      onSave={updateTeacher} returnFocusRef={detailTriggerRef} fallbackFocusRef={addButtonRef}
      onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
  </div>
}
