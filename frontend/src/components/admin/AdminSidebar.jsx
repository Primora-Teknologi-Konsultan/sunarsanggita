import { NavLink } from 'react-router-dom'
import { Bell, CalendarClock, ClipboardCheck, GraduationCap, LayoutDashboard, LogOut, Music2, Users } from 'lucide-react'
import logo from '@/assets/images/logo-sunar-sanggita.jpg'
import { Button } from '@/components/ui/button'

const items = [
  { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: 'jadwal-les', label: 'Jadwal Les', icon: CalendarClock },
  { path: 'data-siswa', label: 'Data Siswa', icon: GraduationCap },
  { path: 'data-pengajar', label: 'Data Pengajar', icon: Users },
  { path: 'data-studio', label: 'Data Studio', icon: Music2 },
  { path: 'konfirmasi-jadwal', label: 'Konfirmasi Jadwal', icon: ClipboardCheck },
  { path: 'pengingat', label: 'Pengingat', icon: Bell },
]

export default function AdminSidebar({ onLogout, onNavigate }) {
  return (
    <aside className="admin-sidebar" aria-label="Sidebar admin">
      <div className="admin-brand">
        <img src={logo} alt="Sunar Sanggita Music" width="100" height="100" />
        <p>SUNAR SANGGITA<br />MELODI NUSANTARA</p>
      </div>
      <nav aria-label="Navigasi admin">
        {items.map(({ path, label, icon: Icon }) => (
          <NavLink key={path} to={`/admin/${path}`} onClick={onNavigate} end className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}>
            <span className="admin-nav-content"><Icon size={22} aria-hidden="true" /><span>{label}</span></span>
          </NavLink>
        ))}
      </nav>
      <Button className="admin-logout" onClick={onLogout}><LogOut size={23} aria-hidden="true" />Keluar</Button>
    </aside>
  )
}
