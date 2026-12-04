import { useContext } from 'react'
import { AdminDataContext } from '@/contexts/adminDataContext'

export function useAdminData() {
  const context = useContext(AdminDataContext)
  if (!context) throw new Error('useAdminData membutuhkan AdminDataProvider.')
  return context
}
