import { api } from '@/services/api'
import { responseData } from '@/services/catalogs'
import { normalizeTeacherWhatsapp } from '@/services/teachers'

export const isApiUuid = (value) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

export function guardianFromApi(row) {
  if (!isApiUuid(row?.id) || typeof row.name !== 'string' || typeof row.whatsapp !== 'string') throw new Error('Format data wali dari server tidak sesuai. Hubungi admin.')
  return { id: row.id, name: row.name, whatsapp: row.whatsapp, studentCount: Array.isArray(row.students) ? row.students.length : null }
}

export async function getGuardians(options = {}) {
  const rows = responseData(await api.get('/guardians', options))
  if (!Array.isArray(rows)) throw new Error('Format daftar wali dari server tidak sesuai.')
  return rows.map(guardianFromApi)
}

export async function getGuardian(id, options = {}) {
  if (!isApiUuid(id)) throw new Error('Identitas wali tidak valid. Muat ulang data.')
  return guardianFromApi(responseData(await api.get(`/guardians/${encodeURIComponent(id)}`, options)))
}

export async function createGuardian(form) {
  return guardianFromApi(responseData(await api.post('/guardians', { name: form.guardianName.trim(), whatsapp: normalizeTeacherWhatsapp(form.guardianPhone) })))
}

export function matchingGuardian(guardians, phone) {
  const normalized = normalizeTeacherWhatsapp(phone)
  return normalized ? guardians.find((row) => row.whatsapp === normalized) || null : null
}
