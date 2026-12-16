import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, UserRound, ShieldCheck, IdCard } from 'lucide-react'
import logo from '@/assets/images/logo-sunar-sanggita.jpg'
import LoginField from '@/components/common/LoginField'
import { Button } from '@/components/ui/button'
import { login, loginTeacher, readRememberedUsername, rememberUsername } from '@/services/auth'
import { validateLogin, validateTeacherLogin } from '@/utils/validateLogin'
import './login.css'

export default function Login({ onLogin, sessionMessage = '' }) {
  const [username, setUsername] = useState(readRememberedUsername)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(() => Boolean(readRememberedUsername()))
  const [showPassword, setShowPassword] = useState(false)
  const [showPin, setShowPin] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [role, setRole] = useState('admin')
  const [teacherCode, setTeacherCode] = useState('')
  const [pin, setPin] = useState('')
  const formRef = useRef(null)
  const submitButton = useRef(null)
  const submissionRef = useRef(false)
  const navigate = useNavigate()
  const hasFieldErrors = Object.keys(errors).length > 0
  const generalMessage = hasFieldErrors ? '' : message || sessionMessage

  useEffect(() => {
    document.title = 'Masuk ke Akun | Sunar Sanggita Music'
    document.getElementById('login-heading')?.focus()
  }, [])

  useEffect(() => {
    const field = Object.keys(errors)[0]
    if (field) formRef.current?.elements[field]?.focus()
  }, [errors])

  function changeRole(nextRole) {
    setRole(nextRole); setUsername(''); setPassword(''); setTeacherCode(''); setPin('')
    setErrors({}); setMessage(''); setShowPassword(false); setShowPin(false); setRemember(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submissionRef.current) return
    const nextErrors = role === 'admin' ? validateLogin({ username, password }) : validateTeacherLogin({ teacherCode, pin })
    setErrors(nextErrors)
    setMessage('')
    if (Object.keys(nextErrors).length) return
    submissionRef.current = true
    submitButton.current?.focus()
    setSubmitting(true)
    try {
      const user = role === 'admin' ? await login({ username, password }) : await loginTeacher({ teacherCode, pin })
      if (role === 'admin') rememberUsername(username, remember)
      setPassword(''); setPin('')
      onLogin(user)
      navigate(`/${user.role}/dashboard`, { replace: true })
    } catch (error) {
      const text = error.message || 'Belum berhasil masuk. Silakan coba kembali.'
      if (error.status === 401) {
        const field = role === 'admin' ? 'password' : 'pin'
        setErrors({ [field]: text })
      } else {
        setMessage(text)
      }
    } finally {
      submissionRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page" aria-labelledby="login-heading">
      <div className="login-layout">
        <img className="login-logo" src={logo} alt="Sunar Sanggita Music" width="921" height="921" />
        <section className="login-panel">
          <header>
            <h1 id="login-heading" tabIndex={-1}>Masuk ke Akun</h1>
            <p className="login-subtitle">Selamat datang, silakan masuk ke akun Anda.</p>
          </header>
          <form ref={formRef} onSubmit={handleSubmit} noValidate aria-busy={submitting}>
            <fieldset className="login-roles" disabled={submitting}>
              <legend>Masuk sebagai</legend>
              <div className="login-role-options">{[['admin', 'Admin', ShieldCheck], ['pengajar', 'Pengajar', UserRound]].map(([value, label, Icon]) => <label key={value}>
                <input type="radio" name="role" value={value} checked={role === value} onChange={() => changeRole(value)} />
                <span><Icon size={20} aria-hidden="true" />{label}</span>
              </label>)}</div>
            </fieldset>
            <p className="sr-only" role="status">{role === 'admin' ? 'Admin masuk menggunakan username dan password.' : 'Pengajar masuk menggunakan kode pengajar dan PIN enam digit yang diberikan admin.'}</p>
            <div className="login-fields">
              {role === 'admin' ? <>
                <LoginField id="username" name="username" label="Username" placeholder="Masukkan username"
                  autoComplete="username" autoCapitalize="none" spellCheck={false} required disabled={submitting}
                  value={username} onChange={(event) => setUsername(event.target.value)} error={errors.username}>
                  <UserRound className="login-field-icon" aria-hidden="true" />
                </LoginField>
                <LoginField id="password" name="password" label="Password" placeholder="Masukkan password"
                  type={showPassword ? 'text' : 'password'} autoComplete="current-password" required disabled={submitting}
                  value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password}>
                  <Button className="password-toggle" onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} aria-controls="password">
                    {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </Button>
                </LoginField>
              </> : <>
                <LoginField id="teacherCode" name="teacherCode" label="Kode Pengajar" placeholder="Masukkan Kode Pengajar"
                  required disabled={submitting} autoComplete="username" autoCapitalize="characters" spellCheck={false} maxLength={20}
                  helper="Gunakan kode dan PIN Pengajar yang diberikan oleh admin."
                  value={teacherCode} onChange={(event) => setTeacherCode(event.target.value)} error={errors.teacherCode}>
                  <IdCard className="login-field-icon" aria-hidden="true" />
                </LoginField>
                <LoginField id="pin" name="pin" label="PIN Pengajar" placeholder="Masukkan PIN Pengajar"
                  type={showPin ? 'text' : 'password'} inputMode="numeric" autoComplete="current-password" maxLength={6}
                  required disabled={submitting} helper="PIN terdiri dari enam digit angka."
                  value={pin} onChange={(event) => setPin(event.target.value)} error={errors.pin}>
                  <Button className="password-toggle" onClick={() => setShowPin(!showPin)}
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'} aria-controls="pin">
                    {showPin ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </Button>
                </LoginField>
              </>}
            </div>
            {role === 'admin' && <label className="remember-label">
              <input type="checkbox" disabled={submitting} aria-describedby="remember-help" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
              <span>Ingat saya</span>
            </label>}
            {role === 'admin' && <p id="remember-help" className="sr-only">Hanya mengingat username pada perangkat ini, bukan password atau sesi masuk.</p>}
            <div className="login-feedback">
              {hasFieldErrors && <p className="login-error">Belum berhasil masuk. Periksa kolom yang ditandai.</p>}
              <div aria-live="assertive" aria-atomic="true">
                {generalMessage && <p className="login-error">{generalMessage}</p>}
              </div>
            </div>
            <Button ref={submitButton} className="login-submit" type="submit" aria-label="Masuk"
              loading={submitting} loadingText="Memproses..." keepFocusWhileLoading>
              <span>Masuk</span>
            </Button>
          </form>
          <p className="sr-only" role="status">{submitting ? 'Sedang memproses autentikasi.' : ''}</p>
          <p className="login-help login-contact">Kesulitan masuk? Hubungi admin.</p>
        </section>
      </div>
    </main>
  )
}
