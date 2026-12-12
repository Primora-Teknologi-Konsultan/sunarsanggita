import { api } from '@/services/api'
import { apiRecord, responseData } from '@/services/catalogs'

function relationRecords(rows, key) {
  if (!Array.isArray(rows)) throw new Error('Format relasi pengajar dari server tidak sesuai.')
  return rows.map((relation) => apiRecord(relation[key]))
}

// Allowlist eksplisit: initialPin/passwordHash tidak pernah menjadi data master.
export function teacherFromApi(row) {
  const record = apiRecord({ id: row?.id, name: row?.user?.name, isActive: row?.isActive })
  const user = apiRecord(row.user)
  if (typeof row.teacherCode !== 'string' || !row.teacherCode || typeof row.whatsapp !== 'string') throw new Error('Format identitas pengajar dari server tidak sesuai.')
  const instrumentRelations = relationRecords(row.instruments, 'instrument')
  const studioRelations = relationRecords(row.studios, 'studio')
  return {
    ...record, userId: user.id, userIsActive: user.isActive, teacherCode: row.teacherCode,
    accountId: row.teacherCode, phone: row.whatsapp, instrumentRelations, studioRelations,
    instrumentIds: instrumentRelations.map((item) => item.id), studioIds: studioRelations.map((item) => item.id),
    instruments: instrumentRelations.map((item) => item.name), studios: studioRelations.map((item) => item.name),
  }
}

export function teacherStatus(teacher) { return teacher.isActive && teacher.userIsActive ? 'Aktif' : 'Tidak aktif' }

export async function getTeachers(options = {}) {
  const rows = responseData(await api.get('/teachers', options))
  if (!Array.isArray(rows)) throw new Error('Format daftar pengajar dari server tidak sesuai.')
  return rows.map(teacherFromApi)
}

export async function getTeacher(id, options = {}) {
  return teacherFromApi(responseData(await api.get(`/teachers/${encodeURIComponent(id)}`, options)))
}

export function normalizeTeacherWhatsapp(value) {
  if (typeof value !== 'string' || !/^[+\d\s().-]*$/.test(value)) return null
  const compact = value.trim().replace(/[\s().-]/g, '')
  const normalized = compact.startsWith('08') ? `62${compact.slice(1)}` : compact.startsWith('+62') ? compact.slice(1) : compact
  return /^62\d{8,13}$/.test(normalized) ? normalized : null
}

const sameIds = (first, second) => JSON.stringify([...first].sort()) === JSON.stringify([...second].sort())

export function validateApiTeacher(form, catalogs, original = null) {
  const errors = {}
  if (form.name.trim().length < 2 || form.name.trim().length > 100) errors.name = 'Nama pengajar harus terdiri dari 2–100 karakter.'
  if (!normalizeTeacherWhatsapp(form.phone)) errors.phone = 'Masukkan nomor WhatsApp Indonesia yang valid dengan awalan 08, +62, atau 62.'
  for (const [field, originalKey, label] of [['instruments', 'instrumentIds', 'instrumen'], ['studios', 'studioIds', 'studio']]) {
    const values = form[field]
    if (!Array.isArray(values) || !values.length) errors[field] = `Pilih minimal satu ${label}.`
    else if (new Set(values).size !== values.length) errors[field] = `Pilihan ${label} tidak boleh duplikat.`
    else if (!original || !sameIds(values, original[originalKey])) {
      if (values.some((id) => !catalogs[field].some((row) => row.id === id && row.isActive))) errors[field] = `Pilih ${label} aktif yang tersedia dari server.`
    }
  }
  return errors
}

export function teacherToApiForm(teacher) {
  return { name: teacher.name, phone: teacher.phone, instruments: [...teacher.instrumentIds], studios: [...teacher.studioIds] }
}

export function teacherPayload(form) {
  return { name: form.name.trim(), whatsapp: normalizeTeacherWhatsapp(form.phone), instrumentIds: [...form.instruments], studioIds: [...form.studios] }
}

export function teacherPatch(original, form) {
  const payload = teacherPayload(form), patch = {}
  if (payload.name !== original.name) patch.name = payload.name
  if (payload.whatsapp !== original.phone) patch.whatsapp = payload.whatsapp
  if (!sameIds(payload.instrumentIds, original.instrumentIds)) patch.instrumentIds = payload.instrumentIds
  if (!sameIds(payload.studioIds, original.studioIds)) patch.studioIds = payload.studioIds
  return patch
}

export async function createTeacher(form) {
  const data = responseData(await api.post('/teachers', teacherPayload(form)))
  let teacher = null
  try { teacher = teacherFromApi(data) } catch { /* Respons sukses dapat belum lengkap; jangan ulangi POST yang telah berhasil. */ }
  const initialPin = typeof data.initialPin === 'string' && /^\d{6}$/.test(data.initialPin) ? data.initialPin : null
  const teacherCode = typeof data.teacherCode === 'string' && data.teacherCode ? data.teacherCode : null
  const name = typeof data.user?.name === 'string' ? data.user.name : form.name.trim()
  // Kredensial terpisah dari DTO master; tidak melakukan request untuk mendapatkan PIN lagi.
  return { teacher, credentials: { name, teacherCode, initialPin } }
}
export async function updateTeacher(original, form) {
  const patch = teacherPatch(original, form)
  if (!Object.keys(patch).length) return { teacher: original, unchanged: true }
  return { teacher: teacherFromApi(responseData(await api.patch(`/teachers/${encodeURIComponent(original.id)}`, patch))), unchanged: false }
}

export function teacherApiError(error, mutation = false) {
  const status = error.response?.status
  const errors = {}
  let message
  if (mutation && (!status || status >= 500)) message = 'Hasil penyimpanan belum dapat dipastikan. Periksa daftar Pengajar sebelum mencoba kembali. Jangan mengulang pembuatan akun hanya untuk memperoleh PIN.'
  else if (!status && !error.request && !error.code) message = error.message || 'Data pengajar belum dapat diproses.'
  else if (!status) message = 'Tidak dapat memuat data. Periksa koneksi dan backend lokal.'
  else if (status === 401) message = 'Sesi Anda telah berakhir. Silakan masuk kembali.'
  else if (status === 403) message = 'Anda tidak memiliki izin Admin untuk mengakses atau mengubah data Pengajar.'
  else if (status === 404) message = 'Pengajar tidak ditemukan. Muat ulang daftar sebelum mencoba kembali.'
  else if (status === 409) message = 'Data bertentangan dengan data yang sudah tersimpan. Muat ulang daftar dan periksa kembali isian.'
  else if (status === 400) {
    message = 'Data Pengajar belum valid. Periksa nama, nomor WhatsApp, serta pilihan instrumen dan studio aktif.'
    const details = (error.response.data?.details || []).join(' ')
    if (/name/.test(details)) errors.name = 'Nama pengajar harus terdiri dari 2–100 karakter.'
    if (/whatsapp/.test(details)) errors.phone = 'Gunakan nomor WhatsApp Indonesia yang valid.'
    if (/instrumentIds/.test(details) || /instrumen/i.test(error.response.data?.message || '')) errors.instruments = 'Pilih minimal satu instrumen aktif yang tersedia.'
    if (/studioIds/.test(details) || /studio/i.test(error.response.data?.message || '')) errors.studios = 'Pilih minimal satu studio aktif yang tersedia.'
  } else if (status === 429) message = 'Terlalu banyak permintaan. Silakan coba kembali nanti.'
  else message = 'Server belum dapat memuat data Pengajar. Silakan coba kembali.'
  return { error: message, errors }
}
