import { useCallback } from 'react'
import { useApiResource } from '@/hooks/useApiResource'
import { getStudent, studentApiError } from '@/services/students'
import DetailStudentDialog from './DetailStudentDialog'
import EditStudentDialog from './EditStudentDialog'

export default function StudentRecordDialog({ studentId, type, ...props }) {
  const fetcher = useCallback((options) => getStudent(studentId, options), [studentId])
  const request = useApiResource(fetcher, studentApiError)
  const Component = type === 'detail' ? DetailStudentDialog : EditStudentDialog
  return <Component {...props} student={request.data} request={request} />
}
