import { useLocation } from 'react-router-dom'
import { useAdminData } from '@/hooks/useAdminData'
import DataLoadingBoundary from '@/components/common/DataLoadingBoundary'

const layouts = {
  'jadwal-les': { columns: 7, rows: 6, statCount: 4 },
  'data-siswa': { columns: 5, rows: 10 },
  'data-pengajar': { columns: 7, rows: 10 },
  'data-studio': { columns: 5, rows: 6 },
  'konfirmasi-jadwal': { columns: 5, rows: 10, statCount: 3 },
  pengingat: { columns: 5, rows: 10, statCount: 3 },
}

export default function AdminPageData({ children }) {
  const page = useLocation().pathname.split('/').at(-1)
  // API integration can supply requestStates[page] = {status, error}.
  // Current synchronous shared data has no request to wait for.
  const { requestStates } = useAdminData()
  return <DataLoadingBoundary {...layouts[page]} {...requestStates?.[page]} dashboard={page === 'dashboard'}>{children}</DataLoadingBoundary>
}
