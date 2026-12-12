import { api, clearAccessToken, setAccessToken } from '@/services/api'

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
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload))
    return Number.isFinite(exp) ? exp * 1000 : null
  } catch { return null }
}

function sessionFromProfile(data, profile) {
  const role = roles[profile?.role]
  const teacherId = profile?.teacher?.id
  const expiresAt = tokenExpiresAt(data.accessToken)
  if (!role || !profile.id || profile.id !== data.user?.id || profile.role !== data.user?.role ||
      profile.isActive !== true || !expiresAt || expiresAt <= Date.now() ||
      (role === 'pengajar' && (!teacherId || teacherId !== data.user.teacherId))) {
    throw new Error('Profil atau sesi dari server tidak valid. Silakan hubungi admin.')
  }
  return {
    id: profile.id, name: profile.name, username: profile.username,
    role, teacherId: teacherId || null, teacherCode: profile.teacher?.teacherCode || null,
    authSource: 'api', expiresAt,
  }
}

async function authenticate(payload) {
  if (!api.defaults.baseURL) throw new Error('Alamat API belum dikonfigurasi. Hubungi admin.')
  let receivedToken = false
  try {
    const response = await api.post('/auth/login', payload)
    const data = response.data?.data
    if (response.data?.success !== true || data?.tokenType !== 'Bearer' || typeof data.accessToken !== 'string') {
      throw new Error('Respons autentikasi server tidak valid. Silakan hubungi admin.')
    }
    setAccessToken(data.accessToken)
    receivedToken = true
    const result = await api.get('/auth/me', { skipSessionInvalidation: true })
    if (result.data?.success !== true) throw new Error('Respons profil pengguna tidak valid. Silakan hubungi admin.')
    return sessionFromProfile(data, result.data.data)
  } catch (error) {
    clearAccessToken()
    if (error.response || error.request || error.code) {
      throw authenticationError(error, Boolean(payload.teacherCode), receivedToken)
    }
    throw error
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
