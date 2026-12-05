import { useEffect, useRef } from 'react'
import { useAdminData } from '@/hooks/useAdminData'
import { Button } from '@/components/ui/button'

export default function DashboardPlaceholder({ role, user, onLogout }) {
  const { teachers } = useAdminData()
  const teacher = teachers.find((row) => row.id === user?.teacherId)
  const heading = useRef(null)
  const title = `Dashboard ${role === 'admin' ? 'Admin' : 'Pengajar'}`
  useEffect(() => {
    document.title = `${title} | Sunar Sanggita Music`
    heading.current.focus()
  }, [title])
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 ref={heading} tabIndex={-1} className="mb-4 text-3xl font-bold">{title}</h1>
      <p>Login berhasil. Halaman ini merupakan placeholder sementara; dashboard belum diimplementasikan.</p>
      <p className="my-4">Selamat datang, {teacher?.name || 'Pengajar'}.</p>
      <Button className="rounded-lg border border-indigo-700 px-5 py-3 text-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-4" onClick={onLogout}>Keluar</Button>
    </main>
  )
}
