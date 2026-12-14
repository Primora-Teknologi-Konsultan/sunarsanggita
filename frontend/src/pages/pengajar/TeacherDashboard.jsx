import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CalendarDays, LogOut, Volume2, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import LoadingSpinner from '@/components/common/LoadingSpinner'
import TeacherScheduleCard from '@/components/teacher/TeacherScheduleCard'
import { useTeacherDashboard } from '@/hooks/useTeacherDashboard'
import { useTeacherSpeech } from '@/hooks/useTeacherSpeech'
import { buildTeacherSummary, teacherDateLabel } from '@/utils/teacherDashboard'
import logo from '@/assets/images/logo-sunar-sanggita.jpg'
import './teacherDashboard.css'

// Keep one live node per message source. Muted updates are consumed, not replayed
// when speech stops; no timer or focus change is needed to make announcements.
function TeacherAnnouncement({ message, quiet }) {
  const live = useRef(null), previous = useRef('')
  useEffect(() => {
    if (quiet) {
      previous.current = message
      live.current.textContent = ''
    } else if (message !== previous.current) {
      previous.current = message
      live.current.textContent = message
    }
  }, [message, quiet])
  return <p ref={live} className="sr-only" role="status" aria-live={quiet ? 'off' : 'polite'} aria-atomic="true" />
}

function ScheduleSection({ request, group, quiet }) {
  const title = group === 'today' ? 'Daftar Jadwal Les Hari Ini' : 'Jadwal Les Mendatang'
  const context = group === 'today' ? 'jadwal hari ini' : 'jadwal mendatang'
  const { data, status } = request
  const busy = status === 'loading', pending = useRef(false)
  const retryButton = useRef(null), moreButton = useRef(null)
  const [moreSnapshot, setMoreSnapshot] = useState(null)
  const [moreFocused, setMoreFocused] = useState(false)
  const hasMore = data?.limited > 0
  // Retire the snapshot once it is no longer needed to keep the original button mounted.
  if (moreSnapshot && !busy && (hasMore || !moreFocused)) setMoreSnapshot(null)
  const moreData = hasMore ? data : moreSnapshot

  useEffect(() => { if (!busy) pending.current = false }, [busy, data])
  useLayoutEffect(() => {
    if (busy || hasMore || !moreSnapshot || document.activeElement !== moreButton.current) return
    const previousIds = new Set(moreSnapshot.sessions.map(session => session.scheduleId))
    const firstNew = data?.sessions.find(session => !previousIds.has(session.scheduleId))
    const heading = firstNew && document.getElementById(`teacher-${group}-lesson-${firstNew.scheduleId}`)
    if (heading) {
      // Make only the newly revealed heading focusable, and only until focus leaves it.
      heading.tabIndex = -1
      heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true })
      heading.focus()
    } else {
      retryButton.current?.focus()
    }
  }, [busy, data, group, hasMore, moreSnapshot])
  function run(action) {
    if (busy || pending.current) return
    pending.current = true
    action()
  }
  const partialMessage = data?.failed > 0 ? 'Sebagian data siswa belum berhasil dimuat.' + (group === 'today' ? ' Ringkasan suara belum tersedia.' : '') : ''
  const announcement = busy ? 'Memuat ' + context + '.' : status === 'error' ? title + '. ' + request.error : partialMessage ? title + '. ' + partialMessage : title + ': ' + data.total + ' sesi.'
  return <section className="teacher-schedules">
    <div className="teacher-section-heading"><h2 id={`teacher-${group}-title`}>{title}</h2>
      <Button ref={retryButton} className="teacher-retry" aria-label={status === 'error' ? 'Coba lagi memuat ' + context : 'Muat ulang ' + context}
        aria-disabled={busy || undefined} aria-controls={`teacher-${group}-content`} onClick={() => run(request.retry)}>{status === 'error' ? 'Coba Lagi' : 'Muat Ulang'}</Button>
    </div>
    <TeacherAnnouncement message={announcement} quiet={quiet} />
    <div id={`teacher-${group}-content`} aria-busy={busy || undefined}>
      {busy ? <p className="teacher-state"><LoadingSpinner />Memuat jadwal les...</p> : status === 'error' ? <div className="teacher-state"><p>{request.error}</p></div> : <>
        {partialMessage && <div className="teacher-state"><p>{partialMessage}</p></div>}
        {data.sessions.length ? <div className="teacher-lessons">{data.sessions.map((schedule, index) => <TeacherScheduleCard key={schedule.scheduleId} schedule={schedule} index={index} group={group} />)}</div> : <p className="teacher-state">{group === 'today' ? 'Tidak ada jadwal les hari ini.' : 'Belum ada jadwal les mendatang.'}</p>}
      </>}
      {moreData && <div className="teacher-more">
        <p>Menampilkan {moreData.sessions.length} dari {moreData.total} sesi.{group === 'today' ? ' Muat seluruh jadwal untuk mendengarkan ringkasan.' : ''}</p>
        <Button ref={moreButton} className="teacher-retry" aria-label={'Tampilkan lebih banyak ' + context}
          aria-disabled={busy || !hasMore || undefined} onFocus={() => setMoreFocused(true)} onBlur={() => setMoreFocused(false)}
          onClick={() => run(() => { setMoreSnapshot(data); request.more() })}>Tampilkan Lebih Banyak Jadwal</Button>
      </div>}
    </div>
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
        <div className="teacher-brand"><img src={logo} width="100" height="100" alt="" /><p>SUNAR SANGGITA<br />MELODI NUSANTARA</p></div>
        <div className="teacher-today"><CalendarDays aria-hidden="true" /><time dateTime={date}>{teacherDateLabel(date, true)} WITA</time></div>
      </header>
      <main id="teacher-main" tabIndex={-1}>
        <h1 ref={heading} tabIndex={-1}>Dashboard Pengajar</h1>
        <p className="teacher-greeting">Selamat datang, {name}.</p>
        <section className="teacher-summary">
          <h2 id="teacher-summary-title">Ringkasan Jadwal</h2>
          <p className="teacher-count">Jadwal Hari Ini: {today.status === 'success' ? today.data.total : '—'} Sesi</p>
          <Button className="teacher-listen" onClick={speech.toggle} disabled={!speech.supported || !summary} aria-describedby="teacher-speech-help teacher-speech-error">
            {speech.speaking ? <Square size={24} aria-hidden="true" /> : <Volume2 size={24} aria-hidden="true" />}{speech.speaking ? 'Hentikan Pembacaan' : 'Dengarkan Ringkasan'}
          </Button>
        </section>
        <p id="teacher-speech-help" className="teacher-help">{!speech.supported ? 'Browser ini belum mendukung pembacaan suara. Seluruh jadwal tetap tersedia sebagai teks.' : !complete ? 'Ringkasan suara tersedia setelah seluruh jadwal hari ini berhasil dimuat.' : speech.notice ? speech.notice + ' Anda dapat menghentikan pembacaan kapan saja.' : 'Dengarkan seluruh jadwal hari ini. Anda dapat menghentikan pembacaan kapan saja.'}</p>
        <p id="teacher-speech-error" className="teacher-help">{speech.error}</p>
        <TeacherAnnouncement message={speech.error} quiet={speech.speaking} />
        <ScheduleSection request={today} group="today" quiet={speech.speaking} />
        <ScheduleSection request={upcoming} group="upcoming" quiet={speech.speaking} />
        <footer className="teacher-footer"><Button className="teacher-logout" onClick={logout}><LogOut size={24} aria-hidden="true" />Keluar</Button></footer>
      </main>
    </div>
  </div>
}
