import { Plus, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export default function StudentToolbar({ search, onSearchChange, onAdd, addButtonRef }) {
  return <div className="student-toolbar">
    <div className="student-search"><label htmlFor="student-search" className="sr-only">Cari nama siswa</label><Search size={18} aria-hidden="true" />
      <Input id="student-search" type="search" placeholder="Cari nama siswa..." value={search} onChange={(event) => onSearchChange(event.target.value)} />
    </div>
    <Button ref={addButtonRef} className="student-add" aria-haspopup="dialog" onClick={onAdd}><Plus size={19} aria-hidden="true" />Tambah Siswa</Button>
  </div>
}
