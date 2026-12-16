import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { MapPin, Plus, Search } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import AdminListHeader from '@/components/admin/AdminListHeader'
import StatCard from '@/components/admin/StatCard'
import StudioTable from '@/components/admin/studios/StudioTable'
import AddStudioDialog from '@/components/admin/studios/AddStudioDialog'
import StudioRecordDialog from '@/components/admin/studios/StudioRecordDialog'
import StudioRequestState from '@/components/admin/studios/StudioRequestState'
import { SkeletonTable } from '@/components/common/DataLoadingBoundary'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useAdminData } from '@/hooks/useAdminData'
import { useApiResource } from '@/hooks/useApiResource'
import { getBranches, getInstruments, studioBranchPolicy } from '@/services/catalogs'
import { createStudio, getStudios, updateStudio, validateApiStudio, studioApiError } from '@/services/studios'
import { filterStudios } from '@/utils/studios'
import { paginateItems } from '@/utils/pagination'
import './students.css'
import './studios.css'

export default function Studios() {
  const { today } = useAdminData()
  const list = useApiResource(getStudios)
  const branches = useApiResource(getBranches)
  const instruments = useApiResource(getInstruments)
  const [addOpen, setAddOpen] = useState(false)
  const addButtonRef = useRef(null)
  const detailTriggerRef = useRef(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pendingAction, setPendingAction] = useState(null)
  useEffect(() => { document.title = 'Data Studio | Sunar Sanggita Music' }, [])
  const studios = list.data || []
  const policy = studioBranchPolicy(branches.data || [])
  const branchNotice = branches.status === 'loading' ? 'Memuat cabang aktif sebelum studio dapat disimpan.'
    : branches.status === 'error' ? 'Tambah Studio belum dapat disimpan karena data cabang gagal dimuat. Tutup modal dan pilih Coba Lagi pada informasi cabang.'
      : policy.reason || `Cabang aktif ${policy.branch.name} digunakan otomatis untuk sementara. Aturan Cabang masih menunggu konfirmasi tim.`

  function applySaved(studio) {
    list.accept((previous) => [...(previous || []).filter((row) => row.id !== studio.id), studio].sort((a, b) => a.name.localeCompare(b.name, 'id-ID')))
    setSearch(studio.name); setPage(1)
    setAddOpen(false); setPendingAction(null)
    // Hanya GET yang diulang untuk menyegarkan daftar. POST/PATCH tidak diulang otomatis.
    void list.load({ keepData: true })
  }
  async function saveStudio(form) {
    const errors = validateApiStudio(form)
    if (Object.keys(errors).length) return { errors }
    let creating = false
    try {
      // Periksa ulang cabang saat submit, bukan memakai UUID atau keputusan lama.
      const latest = await getBranches()
      branches.accept(latest)
      const current = studioBranchPolicy(latest)
      if (!current.branch) return { error: current.reason }
      creating = true
      const studio = await createStudio(form, current.branch.id)
      applySaved(studio)
      toast.success('Studio berhasil ditambahkan!', { description: 'Data studio baru berhasil disimpan.' })
      return { studio }
    } catch (error) {
      const result = studioApiError(error, creating)
      toast.error('Gagal menambahkan studio', { description: result.error })
      return result
    }
  }
  async function updateStudioData(original, form) {
    const errors = validateApiStudio(form)
    if (Object.keys(errors).length) return { errors }
    try {
      const result = await updateStudio(original, form)
      if (result.unchanged) {
        setPendingAction(null)
        toast.info('Tidak ada perubahan data studio.')
      } else {
        applySaved(result.studio)
        toast.success('Data studio berhasil diperbarui!', { description: 'Perubahan informasi studio berhasil disimpan.' })
      }
      return result
    } catch (error) {
      const result = studioApiError(error, true)
      toast.error('Gagal memperbarui data studio', { description: result.error })
      return result
    }
  }
  function recordChanged(studioId, updated) {
    list.accept(previous => (previous || []).flatMap(row => row.id === studioId ? (updated ? [updated] : []) : [row]))
    // This list and the studio selectors on other routes use the same GET catalog.
    void list.load({ keepData: true })
    void branches.load({ keepData: true })
    toast.success(updated ? (updated.isActive ? 'Studio berhasil diaktifkan kembali.' : 'Studio berhasil dinonaktifkan.') : 'Studio berhasil dihapus permanen.')
  }
  const pagination = paginateItems(filterStudios(studios, search), page, 10)
  function handleAction(type, studioId, trigger) {
    detailTriggerRef.current = trigger
    setPendingAction({ type, studioId })
  }
  return <div className="students-page studios-page">
    <AdminHeader today={today} breadcrumb="Data Studio" title="Data Studio" subtitle="Kelola informasi dan kapasitas ruangan Sunar Sanggita." />
    <div className="student-stat"><StatCard icon={MapPin} label="Total Studio" value={list.data ? studios.length : '—'} tone="indigo" /></div>
    <StudioRequestState request={branches} label="cabang" />
    {branches.status === 'success' && policy.reason && <p className="student-placeholder" role="status">{policy.reason}</p>}
    <StudioRequestState request={instruments} label="instrumen" />
    {instruments.status === 'success' && !instruments.data.length && <p className="student-placeholder" role="status">Belum ada instrumen dari API. Data Studio tetap dapat digunakan.</p>}
    <section className="student-table-card" aria-labelledby="studio-list-title" aria-busy={list.status === 'loading'}>
      <AdminListHeader id="studio-list-title" title="Daftar Studio">
        <div className="student-toolbar">
          <div className="student-search"><label className="sr-only" htmlFor="studio-search">Cari nama studio</label><Search size={18} aria-hidden="true" />
            <Input id="studio-search" type="search" placeholder="Cari nama studio..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
          </div>
          <Button ref={addButtonRef} className="student-add" aria-haspopup="dialog" onClick={() => { setPendingAction(null); setAddOpen(true) }}><Plus size={19} aria-hidden="true" />Tambah Studio</Button>
        </div>
      </AdminListHeader>
      <StudioRequestState request={list} label="daftar studio" onRetry={() => list.load({ keepData: Boolean(list.data) })} />
      {!list.data && list.status === 'loading' && <SkeletonTable columns={5} rows={6} />}
      {list.data && <StudioTable pagination={pagination} onPageChange={setPage} onAction={handleAction} emptyMessage={!studios.length ? 'Belum ada studio yang terdaftar.' : undefined} />}
    </section>
    {addOpen && <AddStudioDialog onSave={saveStudio} onOpenChange={setAddOpen} returnFocusRef={addButtonRef} branchNotice={branchNotice} saveBlocked={branches.status !== 'success' || !policy.branch} />}
    {pendingAction && <StudioRecordDialog key={pendingAction.studioId} {...pendingAction} onSave={updateStudioData} onRecordChanged={recordChanged} returnFocusRef={detailTriggerRef} fallbackFocusRef={addButtonRef} onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
  </div>
}
