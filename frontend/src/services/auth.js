import { api, clearAccessToken, getSessionVersion, persistAccessToken, readSessionToken, setAccessToken } from '@/services/api'

const roles = { ADMIN: 'admin', PENGAJAR: 'pengajar' }

export function authenticationError(error, teacherLogin = false, profileRequest = false) {
  const status = error.response?.status
  let message
  if (status === 400) message = 'Data masuk tidak valid. Periksa kembali isian Anda.'
  else if (status === 401) message = profileRequest ? 'Sesi tidak valid atau sudah kedaluwarsa. Silakan masuk kembali.' : teacherLogin ? 'Kode Pengajar atau PIN tidak sesuai.' : 'Username atau password tidak sesuai.'
  else if (status === 403) message = 'Akses akun ditolak. Silakan hubungi admin.'
  else if (status === 429) message = 'Terlalu banyak percobaan masuk. Silakan coba kembali dalam 15 menit.'
  else if (status >= 500) message = 'Server sedang mengalami gangguan. Silakan coba kembali.'
  else if (status || error.code === 'ERR_BAD_RESPONSE') message = 'Respons server tidak valid. Silakan hubungi admin.'
  else if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') message = 'Waktu koneksi habis. Periksa koneksi Anda dan coba kembali.'
  else message = 'Tidak dapat terhubung ke server. Periksa koneksi Anda dan coba kembali.'
  return Object.assign(new Error(message), { status })
}

// exp hanya menentukan masa sesi UI. Validasi dan otorisasi tetap dilakukan server.
export function tokenExpiresAt(token) {
  try {
    const parts = token.split('.')
    if (parts.length !== 3 || parts.some(part => !part)) return null
    const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload))
    return Number.isFinite(exp) ? exp * 1000 : null
  } catch { return null }
}

function sessionFromProfile(token, profile, expected) {
  const role = Object.hasOwn(roles, profile?.role) ? roles[profile.role] : null
  const teacherId = profile?.teacher?.id
  const expiresAt = tokenExpiresAt(token)
  if (!role || !profile.id || profile.isActive !== true || !expiresAt || expiresAt <= Date.now() ||
      (role === 'pengajar' && !teacherId) ||
      (expected && (profile.id !== expected.id || profile.role !== expected.role ||
        (role === 'pengajar' && teacherId !== expected.teacherId)))) {
    throw Object.assign(new Error('Profil atau sesi dari server tidak valid. Silakan hubungi admin.'), { invalidSession: true })
  }
  return {
    id: profile.id, name: profile.name, username: profile.username,
    role, teacherId: teacherId || null, teacherCode: profile.teacher?.teacherCode || null,
    authSource: 'api', expiresAt,
  }
}

async function authenticate(payload) {
  if (!api.defaults.baseURL) throw new Error('Alamat API belum dikonfigurasi. Hubungi admin.')
  let version = getSessionVersion()
  let receivedToken = false
  try {
    const response = await api.post('/auth/login', payload)
    const data = response.data?.data
    if (response.data?.success !== true || data?.tokenType !== 'Bearer' || typeof data.accessToken !== 'string') {
      throw new Error('Respons autentikasi server tidak valid. Silakan hubungi admin.')
    }
    if (version !== getSessionVersion()) throw new Error('Permintaan masuk sudah tidak berlaku.')
    version = setAccessToken(data.accessToken)
    receivedToken = true
    const result = await api.get('/auth/me', { skipSessionInvalidation: true })
    if (result.data?.success !== true) throw new Error('Respons profil pengguna tidak valid. Silakan hubungi admin.')
    if (version !== getSessionVersion()) throw new Error('Permintaan masuk sudah tidak berlaku.')
    const session = sessionFromProfile(data.accessToken, result.data.data, data.user || {})
    persistAccessToken(data.accessToken)
    return session
  } catch (error) {
    if (version === getSessionVersion()) clearAccessToken()
    if (error.response || error.request || error.code) {
      throw authenticationError(error, Boolean(payload.teacherCode), receivedToken)
    }
    throw error
  }
}

export async function restoreSession(signal) {
  const token = readSessionToken()
  if (token === null) return { user: null }
  const version = getSessionVersion()
  const isCurrent = () => !signal?.aborted && version === getSessionVersion()
  const expiresAt = tokenExpiresAt(token)
  if (!expiresAt || expiresAt <= Date.now()) {
    if (isCurrent()) clearAccessToken()
    return { invalid: true }
  }

  try {
    const result = await api.get('/auth/me', {
      signal, skipSessionInvalidation: true, headers: { Authorization: `Bearer ${token}` },
    })
    if (!isCurrent()) return null
    if (result.data?.success !== true) throw new Error('Respons profil pengguna tidak valid. Silakan coba lagi.')
    const user = sessionFromProfile(token, result.data.data)
    setAccessToken(token)
    return { user }
  } catch (error) {
    if (!isCurrent()) return null
    if (error.invalidSession || error.response?.status === 401 || error.response?.status === 403 || expiresAt <= Date.now()) {
      clearAccessToken()
      return { invalid: true }
    }
    return { error: error.response || error.request || error.code ? authenticationError(error, false, true).message : error.message }
  }
}

export function login({ username, password }) {
  return authenticate({ username: username.trim(), password })
}

export function loginTeacher({ teacherCode, pin }) {
  return authenticate({ teacherCode: teacherCode.trim().toUpperCase(), pin })
}

const storageKey = 'sunar-remembered-username'

export function readRememberedUsername() {
  try { return localStorage.getItem(storageKey) || '' } catch { return '' }
}

// Ingat saya hanya mengingat username, bukan password, PIN, token, atau sesi.
export function rememberUsername(username, remember) {
  try {
    if (remember) localStorage.setItem(storageKey, username.trim())
    else localStorage.removeItem(storageKey)
  } catch { /* Login tetap berjalan jika penyimpanan browser dinonaktifkan. */ }
}
