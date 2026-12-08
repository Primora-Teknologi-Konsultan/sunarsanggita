import { useEffect, useRef } from 'react'
import { CalendarDays, LogOut, Volume2, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import TeacherScheduleCard from '@/components/teacher/TeacherScheduleCard'
import { useAdminData } from '@/hooks/useAdminData'
import { useTeacherSpeech } from '@/hooks/useTeacherSpeech'
import { operationalDate } from '@/utils/reminders'
import { buildTeacherSummary, teacherDateLabel, teacherSchedules } from '@/utils/teacherDashboard'
import logo from '@/assets/images/logo-sunar-sanggita.jpg'
import './teacherDashboard.css'

export default function TeacherDashboard({ user, onLogout }) {
  const { teachers, data, requestStates } = useAdminData()
  const apiSession = user.authSource === 'api'
  const teacher = teachers.find((row) => row.id === user.teacherId)
  const date = operationalDate()
  const rows = !apiSession && teacher ? teacherSchedules(data.schedules, teacher.id, date) : []
  // Optional future API request state. No artificial loading for synchronous data.
  const request = requestStates?.['teacher-dashboard']
  const loading = request?.status === 'loading'
  const failed = request?.status === 'error'
  const name = apiSession ? user.name || 'Pengajar' : teacher?.name || 'Pengajar'
  const speech = useTeacherSpeech(buildTeacherSummary(name, date, rows))
  const heading = useRef(null)
  useEffect(() => { document.title = 'Dashboard Pengajar | Sunar Sanggita Music'; heading.current?.focus() }, [])
  function logout() { speech.stop(); onLogout() }
  return <div className="teacher-page">
    <a className="teacher-skip" href="#teacher-main">Lewati ke konten utama</a>
    <div className="teacher-container">
      <header className="teacher-header">
        <div className="teacher-brand"><img src={logo} width="100" height="100" alt="Logo Sunar Sanggita" /><p>SUNAR SANGGITA<br />MELODI NUSANTARA</p></div>
        <div className="teacher-today"><CalendarDays aria-hidden="true" /><time dateTime={date}>{teacherDateLabel(date, true)} WITA</time></div>
      </header>
      <main id="teacher-main">
        <h1 ref={heading} tabIndex={-1}>Dashboard Pengajar</h1>
        <p className="teacher-greeting">Selamat datang, {name}.</p>
        {apiSession ? <section className="teacher-schedules" aria-labelledby="teacher-api-title"><h2 id="teacher-api-title">Jadwal Les</h2><p className="teacher-state">Anda telah masuk menggunakan akun backend. Data jadwal pengajar belum terintegrasi dengan API, sehingga belum ditampilkan di halaman ini.</p></section> : !teacher ? <p role="alert" className="teacher-state">Data pengajar untuk sesi ini tidak ditemukan. Silakan keluar dan hubungi admin.</p> : <>
          <section className="teacher-summary" aria-labelledby="teacher-summary-title">
            <h2 id="teacher-summary-title">Ringkasan Jadwal</h2>
            <p className="teacher-count">Jadwal Hari Ini: {loading || failed ? '—' : rows.length} Sesi</p>
            <Button className="teacher-listen" onClick={speech.toggle} disabled={!speech.supported || loading || failed} aria-describedby={!speech.supported ? 'teacher-speech-help' : undefined}>
              {speech.speaking ? <Square size={24} aria-hidden="true" /> : <Volume2 size={24} aria-hidden="true" />}{speech.speaking ? 'Hentikan Pembacaan' : 'Dengarkan Ringkasan'}
            </Button>
          </section>
          {!speech.supported && <p id="teacher-speech-help" className="teacher-help">Browser ini belum mendukung pembacaan suara. Seluruh jadwal tetap tersedia sebagai teks.</p>}
          <p className="teacher-help" role="status">{speech.error}</p>
          <p className="sr-only" aria-live={speech.speaking ? 'off' : 'polite'} aria-atomic="true">{!loading && !failed ? `Jadwal hari ini: ${rows.length} sesi.` : ''}</p>
          <section className="teacher-schedules" aria-labelledby="teacher-schedules-title" aria-busy={loading || undefined}>
            <h2 id="teacher-schedules-title">Daftar Jadwal Les Hari Ini</h2>
            {loading ? <p className="teacher-state" role="status"><LoadingSpinner />Memuat jadwal les...</p> : failed ? <div className="teacher-state" role="alert"><p>{request.error || 'Jadwal belum berhasil dimuat.'}</p>{request.retry && <Button className="teacher-retry" onClick={request.retry}>Coba Lagi</Button>}</div> : rows.length ? <div className="teacher-lessons">{rows.map((schedule, index) => <TeacherScheduleCard key={schedule.id} schedule={schedule} index={index} date={date} />)}</div> : <p className="teacher-state">Tidak ada jadwal les hari ini.</p>}
          </section>
        </>}
        <footer className="teacher-footer"><Button className="teacher-logout" onClick={logout}><LogOut size={24} aria-hidden="true" />Keluar</Button></footer>
      </main>
    </div>
  </div>
}
