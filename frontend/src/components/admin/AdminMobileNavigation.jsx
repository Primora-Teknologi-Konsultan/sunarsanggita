import { useEffect, useState } from 'react'
import { Menu } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import AdminSidebar from './AdminSidebar'

export default function AdminMobileNavigation({ onLogout }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => { if (query.matches) setOpen(false) }
    query.addEventListener('change', closeOnDesktop)
    return () => query.removeEventListener('change', closeOnDesktop)
  }, [])
  return <div className="admin-mobile-navigation flex min-w-0 items-center gap-3 lg:hidden">
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="mobile-menu-button shrink-0" aria-label="Buka navigasi admin"><Menu aria-hidden="true" /></Button></DialogTrigger>
      <DialogContent variant="drawer" className="admin-navigation-drawer" inert={!open ? true : undefined} aria-hidden={!open ? true : undefined} closeLabel="Tutup navigasi admin">
        <DialogTitle className="sr-only">Navigasi Admin Sunar Sanggita</DialogTitle>
        <DialogDescription className="sr-only">Pilih halaman admin atau keluar dari sesi.</DialogDescription>
        <AdminSidebar onNavigate={() => setOpen(false)} onLogout={() => { setOpen(false); onLogout() }} />
      </DialogContent>
    </Dialog>
    <span className="min-w-0 font-semibold">Sunar Sanggita Music</span>
  </div>
}
