import { useCallback } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { getTeacher, teacherApiError } from '@/services/teachers'
import DetailTeacherDialog from './DetailTeacherDialog'
import EditTeacherDialog from './EditTeacherDialog'

export default function TeacherRecordDialog({ teacherId, type, ...props }) {
  const fetcher = useCallback((options) => getTeacher(teacherId, options), [teacherId])
  const request = useApiResource(fetcher, teacherApiError)
  const Component = type === 'detail' ? DetailTeacherDialog : EditTeacherDialog
  return <Component {...props} teacher={request.data} request={request} />
}
