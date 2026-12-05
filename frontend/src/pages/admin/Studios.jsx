import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { MapPin, Plus, Search } from 'lucide-react'
import AdminHeader from '@/components/admin/AdminHeader'
import StatCard from '@/components/admin/StatCard'
import StudioTable from '@/components/admin/studios/StudioTable'
import AddStudioDialog from '@/components/admin/studios/AddStudioDialog'
import DetailStudioDialog from '@/components/admin/studios/DetailStudioDialog'
import EditStudioDialog from '@/components/admin/studios/EditStudioDialog'
import { editStudio } from '@/utils/editStudio'
import { prepareStudio } from '@/utils/addStudio'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useAdminData } from '@/hooks/useAdminData'
import { filterStudios } from '@/utils/studios'
import { paginateItems } from '@/utils/pagination'
import './students.css'
import './studios.css'

export default function Studios() {
  const { studios, setStudios, today, data } = useAdminData()
  const [updateNotice, setUpdateNotice] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [savedId, setSavedId] = useState(null)
  const addButtonRef = useRef(null)
  const detailTriggerRef = useRef(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pendingAction, setPendingAction] = useState(null)
  useEffect(() => { document.title = 'Data Studio | Sunar Sanggita Music' }, [])
  useEffect(() => {
    if (savedId) toast.success('Studio berhasil ditambahkan!', { id: `studio-saved-${savedId}`, description: 'Data studio baru berhasil disimpan.' })
  }, [savedId])
  useEffect(() => {
    if (updateNotice) toast.success('Data studio berhasil diperbarui!', { description: 'Perubahan informasi studio berhasil disimpan.' })
  }, [updateNotice])
  function updateStudio(id, form) {
    let result
    try {
      result = editStudio(studios, id, form, data)
      if (result.errors) return result
      if (result.error) throw new Error(result.error)
      setStudios((previous) => previous.map((row) => row.id === id ? { ...row, ...result.studio } : row))
    } catch {
      const error = 'Terjadi kesalahan. Silakan coba kembali.'
      toast.error('Gagal memperbarui data studio', { description: error })
      return { error }
    }
    setSearch(result.studio.name)
    const visible = filterStudios(result.studios, result.studio.name)
    setPage(Math.floor(visible.findIndex((row) => row.id === id) / 10) + 1)
    setPendingAction(null)
    setUpdateNotice({ id })
    return result
  }
  function saveStudio(form) {
    let result
    try {
      result = prepareStudio(form, studios)
      if (result.errors) return result
      setStudios((previous) => [...previous, result.studio])
    } catch {
      const error = 'Terjadi kesalahan. Silakan coba kembali.'
      toast.error('Gagal menambahkan studio', { description: error })
      return { error }
    }
    setSearch(result.studio.name)
    setPage(Math.ceil((filterStudios(studios, result.studio.name).length + 1) / 10))
    setAddOpen(false)
    setSavedId(result.studio.id)
    return result
  }
  const pagination = paginateItems(filterStudios(studios, search), page, 10)
  const selected = studios.find((studio) => studio.id === pendingAction?.studioId)
  function handleAction(type, studioId = null, trigger = null) {
    if (trigger) detailTriggerRef.current = trigger
    setPendingAction({ type, studioId })
  }
  return <div className="students-page studios-page">
    <AdminHeader today={today} breadcrumb="Data Studio" title="Data Studio" subtitle="Kelola informasi dan kapasitas ruangan Sunar Sanggita." />
    <div className="student-stat"><StatCard icon={MapPin} label="Total Studio" value={studios.length} tone="indigo" /></div>
    <div className="student-toolbar">
      <div className="student-search"><label className="sr-only" htmlFor="studio-search">Cari nama studio</label><Search size={18} aria-hidden="true" />
        <Input id="studio-search" type="search" placeholder="Cari nama studio..." value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
      </div>
      <Button ref={addButtonRef} className="student-add" aria-haspopup="dialog" onClick={() => { setPendingAction(null); setAddOpen(true) }}><Plus size={19} aria-hidden="true" />Tambah Studio</Button>
    </div>
    <section className="student-table-card" aria-labelledby="studio-list-title"><h2 id="studio-list-title" className="studio-list-title">Daftar Studio</h2>
      <StudioTable pagination={pagination} onPageChange={setPage} onAction={handleAction} />
    </section>
    {addOpen && <AddStudioDialog onSave={saveStudio} onOpenChange={setAddOpen} returnFocusRef={addButtonRef} />}
    {pendingAction?.type === 'detail' && selected && <DetailStudioDialog studio={selected} returnFocusRef={detailTriggerRef}
      onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
    {pendingAction?.type === 'edit' && selected && <EditStudioDialog key={selected.id} studio={selected} onSave={updateStudio}
      returnFocusRef={detailTriggerRef} fallbackFocusRef={addButtonRef} onOpenChange={(open) => { if (!open) setPendingAction(null) }} />}
  </div>
}
