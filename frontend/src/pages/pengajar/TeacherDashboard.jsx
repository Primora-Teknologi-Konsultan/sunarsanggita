import { useEffect, useRef } from 'react'
import { CalendarDays, LogOut, Volume2, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import TeacherScheduleCard from '@/components/teacher/TeacherScheduleCard'
import { useTeacherDashboard } from '@/hooks/useTeacherDashboard'
import { useTeacherSpeech } from '@/hooks/useTeacherSpeech'
import { buildTeacherSummary, teacherDateLabel } from '@/utils/teacherDashboard'
import logo from '@/assets/images/logo-sunar-sanggita.jpg'
import './teacherDashboard.css'

function ScheduleSection({ request, group }) {
  const title = group === 'today' ? 'Daftar Jadwal Les Hari Ini' : 'Jadwal Les Mendatang'
  const { data, status } = request
  return <section className="teacher-schedules" aria-labelledby={`teacher-${group}-title`} aria-busy={status === 'loading' || undefined}>
    <div className="teacher-section-heading"><h2 id={`teacher-${group}-title`}>{title}</h2>{status === 'success' && <Button className="teacher-retry" aria-label={group === 'today' ? 'Muat ulang jadwal hari ini' : 'Muat ulang jadwal mendatang'} onClick={request.retry}>Muat Ulang</Button>}</div>
    {status === 'loading' ? <p className="teacher-state" role="status"><LoadingSpinner />Memuat jadwal les...</p> : status === 'error' ? <div className="teacher-state"><p role="alert">{request.error}</p><Button className="teacher-retry" onClick={request.retry}>Coba Lagi</Button></div> : <>
      {data.failed > 0 && <div className="teacher-state"><p role="status">Sebagian data siswa belum berhasil dimuat.{group === 'today' ? ' Ringkasan suara belum tersedia.' : ''}</p><Button className="teacher-retry" onClick={request.retry}>Muat Ulang</Button></div>}
      {data.sessions.length ? <div className="teacher-lessons">{data.sessions.map((schedule, index) => <TeacherScheduleCard key={schedule.scheduleId} schedule={schedule} index={index} group={group} />)}</div> : <p className="teacher-state">{group === 'today' ? 'Tidak ada jadwal les hari ini.' : 'Belum ada jadwal les mendatang.'}</p>}
      {data.limited > 0 && <div className="teacher-more"><p>Menampilkan {data.sessions.length} dari {data.total} sesi.{group === 'today' ? ' Muat seluruh jadwal untuk mendengarkan ringkasan.' : ''}</p><Button className="teacher-retry" onClick={request.more}>Tampilkan Lebih Banyak Jadwal</Button></div>}
    </>}
  </section>
}

export default function TeacherDashboard({ user, onLogout }) {
  const { date, today, upcoming } = useTeacherDashboard(user)
  const name = user.name || 'Pengajar'
  const complete = today.status === 'success' && today.data.complete
  const summary = complete ? buildTeacherSummary(name, date, today.data.sessions) : ''
  const speech = useTeacherSpeech(summary)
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
      <main id="teacher-main" tabIndex={-1}>
        <h1 ref={heading} tabIndex={-1}>Dashboard Pengajar</h1>
        <p className="teacher-greeting">Selamat datang, {name}.</p>
        <section className="teacher-summary" aria-labelledby="teacher-summary-title">
          <h2 id="teacher-summary-title">Ringkasan Jadwal</h2>
          <p className="teacher-count">Jadwal Hari Ini: {today.status === 'success' ? today.data.total : '—'} Sesi</p>
          <Button className="teacher-listen" onClick={speech.toggle} disabled={!speech.supported || !summary} aria-describedby="teacher-speech-help">
            {speech.speaking ? <Square size={24} aria-hidden="true" /> : <Volume2 size={24} aria-hidden="true" />}{speech.speaking ? 'Hentikan Pembacaan' : 'Dengarkan Ringkasan'}
          </Button>
        </section>
        <p id="teacher-speech-help" className="teacher-help">{!speech.supported ? 'Browser ini belum mendukung pembacaan suara. Seluruh jadwal tetap tersedia sebagai teks.' : !complete ? 'Ringkasan suara tersedia setelah seluruh jadwal hari ini berhasil dimuat.' : 'Dengarkan seluruh jadwal hari ini. Anda dapat menghentikan pembacaan kapan saja.'}</p>
        <p className="teacher-help" role="status">{speech.error}</p>
        <p className="sr-only" aria-live={speech.speaking ? 'off' : 'polite'} aria-atomic="true">{complete ? `Jadwal hari ini: ${today.data.total} sesi.` : ''}</p>
        <ScheduleSection request={today} group="today" />
        <ScheduleSection request={upcoming} group="upcoming" />
        <footer className="teacher-footer"><Button className="teacher-logout" onClick={logout}><LogOut size={24} aria-hidden="true" />Keluar</Button></footer>
      </main>
    </div>
  </div>
}
