import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import AdminSidebar from '@/components/admin/AdminSidebar'
import AdminMobileNavigation from '@/components/admin/AdminMobileNavigation'
import AdminPageData from '@/components/admin/AdminPageData'
import './admin.css'

export default function AdminLayout({ onLogout }) {
  const { pathname } = useLocation()
  const mainRef = useRef(null)
  useEffect(() => {
    const heading = mainRef.current?.querySelector('h1')
    heading?.focus()
  }, [pathname])
  return (
    <div className="admin-shell">
      <a className="admin-skip-link" href="#admin-main">Lewati ke konten utama</a>
      <div className="admin-desktop-navigation hidden lg:block"><AdminSidebar onLogout={onLogout} /></div>
      <AdminMobileNavigation onLogout={onLogout} />
      <main id="admin-main" className="admin-main" ref={mainRef} tabIndex={-1}><AdminPageData><Outlet /></AdminPageData></main>
    </div>
  )
}
