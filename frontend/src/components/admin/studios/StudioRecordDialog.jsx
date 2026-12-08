import { useCallback } from 'react'
import { getStudio } from '@/services/studios'
import { useApiResource } from '@/hooks/useApiResource'
import DetailStudioDialog from './DetailStudioDialog'
import EditStudioDialog from './EditStudioDialog'

export default function StudioRecordDialog({ studioId, type, ...props }) {
  const fetcher = useCallback((options) => getStudio(studioId, options), [studioId])
  const request = useApiResource(fetcher)
  const Component = type === 'detail' ? DetailStudioDialog : EditStudioDialog
  return <Component {...props} studio={request.data} request={request} />
}
