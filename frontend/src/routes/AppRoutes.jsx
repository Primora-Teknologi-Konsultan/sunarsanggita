import { Navigate, Route, Routes } from 'react-router-dom'
import PageLoader from '@/components/common/PageLoader'
import { Button } from '@/components/ui/button'
import Login from '@/pages/Login'
import TeacherDashboard from '@/pages/pengajar/TeacherDashboard'
import AdminLayout from '@/layouts/AdminLayout'
import AdminDashboard from '@/pages/admin/AdminDashboard'
import Reminders from '@/pages/admin/Reminders'
import LessonSchedules from '@/pages/admin/LessonSchedules'
import Students from '@/pages/admin/Students'
import Teachers from '@/pages/admin/Teachers'
import Studios from '@/pages/admin/Studios'
import ScheduleConfirmations from '@/pages/admin/ScheduleConfirmations'

export default function AppRoutes({ user, onLogin, onLogout, sessionMessage, restoring, restoreError, retryRestore }) {
  function dashboard(role) {
    if (!user) return <Navigate to="/login" replace />
    if (user.role !== role) return <Navigate to={`/${user.role}/dashboard`} replace />
    return <TeacherDashboard user={user} onLogout={onLogout} />
  }
  if (restoring) return <PageLoader label="Memeriksa sesi..." />
  if (restoreError) return <main className="page-loader"><div>
    <h1>Sesi belum dapat diperiksa</h1>
    <p role="alert">{restoreError}</p>
    <div className="mt-4 flex flex-wrap justify-center gap-2">
      <Button variant="default" onClick={retryRestore}>Coba Lagi</Button>
      <Button variant="outline" onClick={onLogout}>Keluar</Button>
    </div>
  </div></main>
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={`/${user.role}/dashboard`} replace /> : <Login onLogin={onLogin} sessionMessage={sessionMessage} />} />
      <Route path="/admin" element={!user ? <Navigate to="/login" replace /> : user.role !== 'admin' ? <Navigate to="/pengajar/dashboard" replace /> : <AdminLayout onLogout={onLogout} />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="jadwal-les" element={<LessonSchedules />} />
        <Route path="data-siswa" element={<Students />} />
        <Route path="data-pengajar" element={<Teachers />} />
        <Route path="data-studio" element={<Studios />} />
        <Route path="konfirmasi-jadwal" element={<ScheduleConfirmations />} />
        <Route path="pengingat" element={<Reminders />} />
      </Route>
      <Route path="/pengajar/dashboard" element={dashboard('pengajar')} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
