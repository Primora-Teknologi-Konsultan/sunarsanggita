import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Users } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import StatCard from '@/components/admin/StatCard'
import StudentToolbar from '@/components/admin/students/StudentToolbar'
import StudentTable from '@/components/admin/students/StudentTable'
import AddStudentDialog from '@/components/admin/students/AddStudentDialog'
import DetailStudentDialog from '@/components/admin/students/DetailStudentDialog'
import EditStudentDialog from '@/components/admin/students/EditStudentDialog'
import { editStudent } from '@/utils/editStudent'
import { prepareStudent } from '@/utils/addStudent'
import { useAdminData } from '@/hooks/useAdminData'
import { filterStudents } from '@/utils/students'
import { paginateItems } from '@/utils/pagination'
import './students.css'

export default function Students() {
  const { students, setStudents, today, data } = useAdminData()
  const [updateNotice, setUpdateNotice] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [savedId, setSavedId] = useState(null)
  const addButtonRef = useRef(null)
  const detailTriggerRef = useRef(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pendingAction, setPendingAction] = useState(null)
  useEffect(() => { document.title = 'Data Siswa | Sunar Sanggita Music' }, [])
  useEffect(() => {
    if (savedId) toast.success('Siswa berhasil ditambahkan!', { id: `student-saved-${savedId}`, description: 'Data siswa baru telah berhasil disimpan.' })
  }, [savedId])
  useEffect(() => {
    if (!updateNotice) return
    toast.success('Data siswa berhasil diperbarui!', { description: 'Perubahan informasi siswa berhasil disimpan.' })
    if (updateNotice.warningCount) toast.warning('Instrumen berbeda dengan jadwal terkait', {
      description: `${updateNotice.warningCount} jadwal perlu diperiksa. Instrumen dan pengajar jadwal tetap seperti sebelumnya.`,
    })
  }, [updateNotice])
  function updateStudent(id, form) {
    let result
    try {
      result = editStudent(students, id, form, data.schedules)
      if (result.errors) return result
      if (result.error) throw new Error(result.error)
      setStudents((previous) => previous.map((row) => row.id === id ? { ...row, ...result.student } : row))
    } catch {
      const error = 'Terjadi kesalahan. Silakan coba kembali.'
      toast.error('Gagal memperbarui data siswa', { description: error })
      return { error }
    }
    setSearch(result.student.name)
    const visible = filterStudents(result.students, result.student.name)
    setPage(Math.floor(visible.findIndex((row) => row.id === id) / 10) + 1)
    setPendingAction(null)
    setUpdateNotice({ id, warningCount: result.warningCount })
    return result
  }
  function saveStudent(form) {
    let result
    try {
      result = prepareStudent(form, `student-local-${crypto.randomUUID()}`)
      if (result.errors) return result
      setStudents((previous) => [...previous, result.student])
    } catch {
      const error = 'Terjadi kesalahan. Silakan coba kembali.'
      toast.error('Gagal menambahkan siswa', { description: error })
      return { error }
    }
    setSearch(result.student.name)
    setPage(Math.ceil((filterStudents(students, result.student.name).length + 1) / 10))
    setAddOpen(false)
    setSavedId(result.student.id)
    return result
  }
  const pagination = paginateItems(filterStudents(students, search), page, 10)
  const selected = students.find((student) => student.id === pendingAction?.studentId)
  function handleAction(type, studentId = null, trigger = null) {
    if (trigger) detailTriggerRef.current = trigger
    setPendingAction({ type, studentId })
  }
  return <div className="students-page">
    <AdminHeader today={today} title="Data Siswa" breadcrumb="Data Siswa" subtitle="Kelola Informasi Siswa Sunar Sanggita Melodi Nusantara" />
    <div className="student-stat"><StatCard icon={Users} value={students.length} label="Total Siswa" tone="indigo" /></div>
    <StudentToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(1) }} addButtonRef={addButtonRef} onAdd={() => { setPendingAction(null); setAddOpen(true) }} />
    <StudentTable pagination={pagination} onPageChange={setPage} onAction={handleAction} />
    {addOpen && <AddStudentDialog onOpenChange={setAddOpen} onSave={saveStudent} returnFocusRef={addButtonRef} />}
    {pendingAction?.type === 'detail' && selected && <DetailStudentDialog student={selected} returnFocusRef={detailTriggerRef}
      onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
    {pendingAction?.type === 'edit' && selected && <EditStudentDialog key={selected.id} student={selected} schedules={data.schedules}
      onSave={updateStudent} returnFocusRef={detailTriggerRef} fallbackFocusRef={addButtonRef}
      onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
  </div>
}
