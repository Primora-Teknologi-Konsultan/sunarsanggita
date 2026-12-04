import { useAdminData } from '@/hooks/useAdminData'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, UserRound, ShieldCheck, IdCard } from 'lucide-react'
import logo from '@/assets/images/logo-sunar-sanggita.jpg'
import LoginField from '@/components/common/LoginField'
import { Button } from '@/components/ui/button'
import { login, loginTeacher, readRememberedUsername, rememberUsername } from '@/services/auth'
import { validateLogin } from '@/utils/validateLogin'
import './login.css'

export default function Login({ onLogin }) {
  const [username, setUsername] = useState(readRememberedUsername)
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(() => Boolean(readRememberedUsername()))
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { teachers } = useAdminData()
  const [role, setRole] = useState('admin')
  const [teacherId, setTeacherId] = useState('')
  const formRef = useRef(null)
  const submissionRef = useRef(false)
  const navigate = useNavigate()

  useEffect(() => { document.title = 'Login | Sunar Sanggita Music'; document.getElementById('login-heading')?.focus() }, [])

  function changeRole(nextRole) {
    setRole(nextRole); setUsername(''); setPassword(''); setTeacherId(''); setErrors({}); setMessage(''); setShowPassword(false); setRemember(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submissionRef.current) return
    const nextErrors = role === 'admin' ? validateLogin({ username, password }) : teacherId.trim() ? {} : { teacherId: 'Masukkan ID Pengajar Anda.' }
    setErrors(nextErrors)
    setMessage('')
    if (Object.keys(nextErrors).length) {
      setMessage('Login belum berhasil. Periksa kolom yang belum diisi.')
      formRef.current.elements[Object.keys(nextErrors)[0]].focus()
      return
    }
    submissionRef.current = true
    if (role === 'admin') setSubmitting(true)
    try {
      const user = role === 'admin' ? await login({ username, password }) : loginTeacher(teacherId, teachers)
      if (role === 'admin') rememberUsername(username, remember)
      setPassword('')
      onLogin(user)
      navigate(`/${user.role}/dashboard`, { replace: true })
    } catch (error) {
      const field = role === 'admin' ? 'password' : 'teacherId'
      setErrors({ [field]: error.message || 'Login gagal. Silakan coba lagi.' })
      setMessage('Login belum berhasil. Periksa informasi yang dimasukkan.')
      formRef.current.elements[field].focus()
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
            <h1 id="login-heading" tabIndex={-1}>Login</h1>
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
            <p className="sr-only" role="status">{role === 'admin' ? 'Login Admin menggunakan username dan password.' : 'Login Pengajar menggunakan ID Pengajar yang diberikan admin.'}</p>
            <div className="login-fields">
              {role === 'admin' ? <>
              <LoginField id="username" name="username" label="Username" placeholder="Masukkan username"
                autoComplete="username" autoCapitalize="none" spellCheck={false} required
                value={username} onChange={(event) => setUsername(event.target.value)} error={errors.username}>
                <UserRound className="login-field-icon" aria-hidden="true" />
              </LoginField>
              <LoginField id="password" name="password" label="Password" placeholder="Masukkan password"
                type={showPassword ? 'text' : 'password'} autoComplete="current-password" required
                value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password}>
                <Button className="password-toggle" onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} aria-controls="password">
                  {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </LoginField>
              </> : <LoginField id="teacherId" name="teacherId" label="ID Pengajar" placeholder="Masukkan ID Pengajar" required autoComplete="username" autoCapitalize="characters" spellCheck={false}
                helper="Gunakan ID Pengajar yang diberikan oleh admin." value={teacherId} onChange={(event) => setTeacherId(event.target.value)} error={errors.teacherId}>
                <IdCard className="login-field-icon" aria-hidden="true" />
              </LoginField>}
            </div>
            {role === 'admin' && <label className="remember-label">
              <input type="checkbox" aria-describedby="remember-help" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
              <span>Ingat saya</span>
            </label>}
            {role === 'admin' && <p id="remember-help" className="sr-only">Hanya mengingat username pada perangkat ini, bukan password atau sesi masuk.</p>}
            <div className="login-feedback" aria-live="assertive" aria-atomic="true">
              {message && <p className="login-error">{message}</p>}
            </div>
            <Button className="login-submit" type="submit" loading={submitting} loadingText="Memproses...">
              <span>Masuk</span>
            </Button>
            <p className="sr-only" role="status">{submitting ? 'Sedang memproses login.' : ''}</p>
          </form>
          <p className="login-help login-contact">Kesulitan masuk? Hubungi admin.</p>
        </section>
      </div>
    </main>
  )
}
