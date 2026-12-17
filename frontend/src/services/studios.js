import { api } from '@/services/api'
import { apiRecord, responseData } from '@/services/catalogs'
import { validateStudio } from '@/utils/addStudio'

export function studioFromApi(row) {
  const record = apiRecord(row)
  if (typeof row.address !== 'string' || typeof row.branchId !== 'string' || !Number.isSafeInteger(row.maxCapacity) || row.maxCapacity < 1) {
    throw new Error('Format data studio dari server tidak sesuai. Hubungi admin.')
  }
  return { ...record, branchId: row.branchId, branchName: row.branch?.name, location: row.address, maxCapacity: row.maxCapacity }
}

export async function getStudios(options = {}) {
  const rows = responseData(await api.get('/studios', options))
  if (!Array.isArray(rows)) throw new Error('Format daftar studio dari server tidak sesuai.')
  return rows.map(studioFromApi)
}

export async function getStudio(id, options = {}) {
  return studioFromApi(responseData(await api.get(`/studios/${encodeURIComponent(id)}`, options)))
}

export function validateApiStudio(form) {
  const errors = validateStudio(form, [])
  const name = form.name.trim(), address = form.location.trim()
  if (!errors.name && (name.length < 2 || name.length > 100)) errors.name = 'Nama studio harus terdiri dari 2–100 karakter.'
  if (!errors.location && (address.length < 10 || address.length > 500)) errors.location = 'Lokasi studio harus terdiri dari 10–500 karakter.'
  if (!errors.maxCapacity && Number(form.maxCapacity) > 2147483647) errors.maxCapacity = 'Kapasitas melebihi batas bilangan yang dapat disimpan.'
  return errors
}

export function studioPayload(form) {
  return { name: form.name.trim(), address: form.location.trim(), maxCapacity: Number(form.maxCapacity) }
}

export function studioPatch(original, form) {
  const payload = studioPayload(form)
  const previous = { name: original.name, address: original.location, maxCapacity: original.maxCapacity }
  // branchId dan isActive tidak diubah oleh form yang belum menyediakan field tersebut.
  return Object.fromEntries(Object.entries(payload).filter(([key, value]) => value !== previous[key]))
}

export async function createStudio(form, branchId) {
  return studioFromApi(responseData(await api.post('/studios', { ...studioPayload(form), branchId })))
}

export async function updateStudio(original, form) {
  const patch = studioPatch(original, form)
  if (!Object.keys(patch).length) return { studio: original, unchanged: true }
  const studio = studioFromApi(responseData(await api.patch(`/studios/${encodeURIComponent(original.id)}`, patch)))
  return { studio, unchanged: false }
}

export function studioApiError(error, mutation = false) {
  const status = error.response?.status
  const errors = {}
  let message
  if (!status && !error.request && !error.code) message = error.message || 'Data belum dapat diproses.'
  else if (!status) message = mutation
    ? 'Hasil penyimpanan belum dapat dipastikan karena koneksi terputus atau waktu koneksi habis. Periksa daftar studio sebelum mencoba menyimpan kembali.'
    : 'Tidak dapat memuat data. Periksa koneksi dan pastikan backend lokal berjalan.'
  else if (status === 401) message = 'Sesi Anda telah berakhir. Silakan masuk kembali.'
  else if (status === 403) message = 'Anda tidak memiliki izin untuk mengakses atau mengubah data ini.'
  else if (status === 404) message = 'Studio atau cabang aktif tidak ditemukan. Muat ulang data sebelum mencoba kembali.'
  else if (status === 409 && /kapasitas/i.test(error.response.data?.message || '')) {
    errors.maxCapacity = `${error.response.data.message}. Sesuaikan slot jadwal terkait terlebih dahulu.`
    message = 'Kapasitas baru ditolak oleh server. Periksa kolom Kapasitas Maksimal.'
  } else if (status === 409) {
    errors.name = 'Nama studio sudah digunakan. Backend mensyaratkan nama studio yang unik.'
    message = 'Data studio tersebut sudah terdaftar.'
  } else if (status === 400) {
    message = 'Data yang dikirim belum valid. Periksa kembali isian studio.'
    for (const detail of error.response.data?.details || []) {
      if (/"(?:body\.)?name"/.test(detail)) errors.name = 'Nama studio harus terdiri dari 2–100 karakter.'
      if (/"(?:body\.)?address"/.test(detail)) errors.location = 'Lokasi studio harus terdiri dari 10–500 karakter.'
      if (/"(?:body\.)?maxCapacity"/.test(detail)) errors.maxCapacity = 'Kapasitas maksimal harus berupa bilangan bulat positif.'
    }
  } else if (status === 429) message = 'Terlalu banyak permintaan. Silakan coba kembali beberapa saat lagi.'
  else message = mutation ? 'Server belum dapat memproses penyimpanan. Periksa daftar studio sebelum mencoba kembali.' : 'Server sedang mengalami gangguan. Silakan coba kembali.'
  return { error: message, errors }
}
