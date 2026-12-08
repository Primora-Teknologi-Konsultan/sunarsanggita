import { api } from '@/services/api'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export function apiRecord(row) {
  if (!row || !uuid.test(row.id) || typeof row.name !== 'string' || typeof row.isActive !== 'boolean') {
    throw new Error('Format data katalog dari server tidak sesuai. Hubungi admin.')
  }
  return { id: row.id, name: row.name, isActive: row.isActive }
}

export function responseData(response) {
  if (response.data?.success !== true || response.data.data == null) throw new Error('Respons data dari server tidak sesuai. Hubungi admin.')
  return response.data.data
}

export async function getInstruments(options = {}) {
  const rows = responseData(await api.get('/instruments', options))
  if (!Array.isArray(rows)) throw new Error('Format daftar instrumen dari server tidak sesuai.')
  return rows.map(apiRecord)
}

export async function getBranches(options = {}) {
  const rows = responseData(await api.get('/branches', options))
  if (!Array.isArray(rows)) throw new Error('Format daftar cabang dari server tidak sesuai.')
  return rows.map((row) => ({ ...apiRecord(row), address: row.address }))
}

// Kebijakan sementara, bukan keputusan bisnis final: tidak memilih di antara beberapa cabang.
export function studioBranchPolicy(branches) {
  const active = branches.filter((row) => row.isActive)
  if (!active.length) return { branch: null, reason: 'Tambah Studio belum dapat disimpan karena tidak ada cabang aktif. Hubungi admin atau tim backend.' }
  if (active.length !== 1) return { branch: null, reason: 'Tambah Studio belum dapat disimpan karena terdapat beberapa cabang aktif. Aturan pemilihan cabang masih menunggu konfirmasi tim.' }
  return { branch: active[0], reason: '' }
}
