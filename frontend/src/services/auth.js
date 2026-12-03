import { accounts } from '@/data/accounts'

// Ganti isi fungsi dengan request Axios ketika kontrak backend tersedia.
export async function login({ username, password }) {
  const account = accounts.find(
    (item) => item.role === 'admin' && item.username === username.trim() && item.password === password,
  )
  if (!account) throw new Error('Username atau password tidak sesuai.')
  return { id: 'admin-demo', username: account.username, role: 'admin' }
}

export function loginTeacher(accountId, teachers) {
  const normalized = accountId.trim().toUpperCase()
  const teacher = teachers.find((row) => row.accountId === normalized)
  if (!teacher) throw new Error('ID Pengajar tidak ditemukan. Silakan periksa kembali ID Anda atau hubungi admin.')
  return { id: teacher.id, teacherId: teacher.id, accountId: teacher.accountId, role: 'pengajar' }
}

const storageKey = 'sunar-remembered-username'

export function readRememberedUsername() {
  try { return localStorage.getItem(storageKey) || '' } catch { return '' }
}

// Remember me hanya mengingat username, bukan password atau sesi autentikasi.
export function rememberUsername(username, remember) {
  try {
    if (remember) localStorage.setItem(storageKey, username.trim())
    else localStorage.removeItem(storageKey)
  } catch { /* Login tetap berjalan jika penyimpanan browser dinonaktifkan. */ }
}
