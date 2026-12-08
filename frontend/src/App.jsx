import { Suspense } from 'react'
import { BrowserRouter } from 'react-router-dom'
import AppRoutes from '@/routes/AppRoutes'
import { Toaster } from '@/components/ui/sonner'
import AdminDataProvider from '@/contexts/AdminDataProvider'
import PageLoader from '@/components/common/PageLoader'
import { useAuthSession } from '@/hooks/useAuthSession'

export default function App() {
  const session = useAuthSession()
  return (
    <AdminDataProvider><BrowserRouter>
      <Suspense fallback={<PageLoader />}><AppRoutes {...session} /></Suspense>
      <Toaster />
    </BrowserRouter></AdminDataProvider>
  )
}
