import StudioRequestState from '@/components/admin/studios/StudioRequestState'

export default function TeacherCatalogState({ instruments, studios }) {
  return <>
    <StudioRequestState request={instruments} label="instrumen" />
    <StudioRequestState request={studios} label="studio" />
    {instruments.status === 'success' && !instruments.data.some((row) => row.isActive) && <p role="status" className="teacher-placeholder">Belum ada instrumen aktif untuk penempatan baru.</p>}
    {studios.status === 'success' && !studios.data.some((row) => row.isActive) && <p role="status" className="teacher-placeholder">Belum ada studio aktif untuk penempatan baru.</p>}
  </>
}
