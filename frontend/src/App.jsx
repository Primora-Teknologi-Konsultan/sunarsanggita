import { Suspense, useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import AppRoutes from '@/routes/AppRoutes'
import { Toaster } from '@/components/ui/sonner'
import AdminDataProvider from '@/contexts/AdminDataProvider'
import PageLoader from '@/components/common/PageLoader'

export default function App() {
  const [user, setUser] = useState(null)
  return (
    <AdminDataProvider><BrowserRouter>
      <Suspense fallback={<PageLoader />}><AppRoutes user={user} onLogin={setUser} onLogout={() => setUser(null)} /></Suspense>
      <Toaster />
    </BrowserRouter></AdminDataProvider>
  )
}
