import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Users } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import AdminListHeader from '@/components/admin/AdminListHeader'
import StatCard from '@/components/admin/StatCard'
import StudentToolbar from '@/components/admin/students/StudentToolbar'
import StudentTable from '@/components/admin/students/StudentTable'
import AddStudentDialog from '@/components/admin/students/AddStudentDialog'
import StudentRecordDialog from '@/components/admin/students/StudentRecordDialog'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { SkeletonTable } from '@/components/common/DataLoadingBoundary'
import { useAdminData } from '@/hooks/useAdminData'
import { useApiResource } from '@/hooks/useApiResource'
import { getInstruments } from '@/services/catalogs'
import { getGuardians } from '@/services/guardians'
import { getStudents, saveStudentWithGuardian, studentApiError } from '@/services/students'
import { paginateItems } from '@/utils/pagination'
import { filterStudents } from '@/utils/students'
import './students.css'
import '@/components/admin/students/studentApi.css'

export default function Students() {
  const { today } = useAdminData()
  const list = useApiResource(getStudents, studentApiError)
  const instruments = useApiResource(getInstruments, studentApiError)
  const guardians = useApiResource(getGuardians, studentApiError)
  const [addOpen, setAddOpen] = useState(false), [pendingAction, setPendingAction] = useState(null)
  const [search, setSearch] = useState(''), [page, setPage] = useState(1)
  const addButtonRef = useRef(null), detailTriggerRef = useRef(null)
  useEffect(() => { document.title = 'Data Siswa | Sunar Sanggita Music' }, [])
  const students = list.data || []
  const filtered = filterStudents(students, search)
  const pagination = paginateItems(filtered, page, 10)
  function acceptGuardian(guardian) {
    guardians.accept((previous) => [...(previous || []).filter((row) => row.id !== guardian.id), guardian].sort((a, b) => a.name.localeCompare(b.name, 'id-ID')))
  }
  async function save(form, onGuardianCreated, original = null) {
    const result = await saveStudentWithGuardian({ form, original, instruments: instruments.data || [], guardians: guardians.data || [], onGuardianCreated })
    if (result.student) {
      if (result.unchanged) toast.info('Tidak ada perubahan data siswa.')
      else {
        list.accept((previous) => [...(previous || []).filter((row) => row.id !== result.student.id), result.student].sort((a, b) => a.name.localeCompare(b.name, 'id-ID')))
        setSearch(result.student.name); setPage(1)
        toast.success(original ? 'Data siswa berhasil diperbarui!' : 'Siswa berhasil ditambahkan!', { description: original ? 'Perubahan informasi siswa berhasil disimpan.' : 'Data siswa baru telah berhasil disimpan.' })
        void list.load({ keepData: true })
      }
      const statusChanged = original && form.status !== original.status && result.student.status === form.status
      setAddOpen(false)
      setPendingAction(statusChanged ? { type: 'detail', studentId: result.student.id } : null)
    } else if (result.error) toast.error(original ? 'Gagal memperbarui data siswa' : 'Gagal menambahkan siswa', { description: result.error })
    return result
  }
  function recordChanged(studentId, updated) {
    list.accept(previous => (previous || []).flatMap(row => row.id === studentId ? (updated ? [updated] : []) : [row]))
    void list.load({ keepData: true })
    toast.success(updated ? (updated.status === 'AKTIF' ? 'Siswa berhasil diaktifkan kembali.' : 'Siswa berhasil dinonaktifkan.') : 'Data siswa berhasil dihapus permanen.')
  }
  function handleAction(type, studentId, trigger) { detailTriggerRef.current = trigger; setPendingAction({ type, studentId }) }
  const catalogs = { instruments, guardians, onGuardianAvailable: acceptGuardian }
  return <div className="students-page">
    <AdminHeader today={today} title="Data Siswa" breadcrumb="Data Siswa" subtitle="Kelola Informasi Siswa Sunar Sanggita Melodi Nusantara" />
    <div className="student-stat"><StatCard icon={Users} value={list.data ? students.length : '—'} label="Total Siswa" tone="indigo" /></div>
    <section className="student-table-card" aria-labelledby="student-list-title" aria-busy={list.status === 'loading'}>
      <AdminListHeader id="student-list-title" title="Daftar Siswa">
      <StudentToolbar search={search} onSearchChange={(value) => { setSearch(value); setPage(1) }} addButtonRef={addButtonRef} onAdd={() => { setPendingAction(null); setAddOpen(true) }} />
      </AdminListHeader>
      <StudioRequestState request={list} label="daftar siswa" onRetry={() => list.load({ keepData: Boolean(list.data) })} />
      {!list.data && list.status === 'loading' && <SkeletonTable columns={5} rows={6} />}
      {list.data && <StudentTable pagination={pagination} onPageChange={setPage} onAction={handleAction} emptyMessage={!students.length ? 'Belum ada siswa yang terdaftar.' : undefined} />}
    </section>
    {addOpen && <AddStudentDialog {...catalogs} onOpenChange={setAddOpen} onSave={(form, onGuardianCreated) => save(form, onGuardianCreated)} returnFocusRef={addButtonRef} />}
    {pendingAction && <StudentRecordDialog key={`${pendingAction.type}:${pendingAction.studentId}`} {...pendingAction} {...catalogs} onRecordChanged={recordChanged} onSave={(original, form, onGuardianCreated) => save(form, onGuardianCreated, original)}
      returnFocusRef={detailTriggerRef} fallbackFocusRef={addButtonRef} onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
  </div>
}
