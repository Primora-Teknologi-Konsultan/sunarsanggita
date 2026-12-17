import { api } from '@/services/api'
import { apiRecord, responseData } from '@/services/catalogs'
import { normalizeTeacherWhatsapp } from '@/services/teachers'
import { createGuardian, getGuardian, getGuardians, guardianFromApi, isApiUuid, matchingGuardian } from '@/services/guardians'

export const studentStatusLabels = { CALON: 'Calon', TRIAL_TERJADWAL: 'Trial terjadwal', TRIAL_SELESAI: 'Trial selesai', MENUNGGU_KEPUTUSAN: 'Menunggu keputusan', AKTIF: 'Aktif', CUTI: 'Cuti', BERHENTI: 'Berhenti', TIDAK_LANJUT: 'Tidak lanjut', NONAKTIF: 'Nonaktif' }
export const studentStatusLabel = (status) => studentStatusLabels[status] || status

export function studentFromApi(row) {
  if (!isApiUuid(row?.id) || typeof row.name !== 'string' || !Object.hasOwn(studentStatusLabels, row.status) || !Array.isArray(row.instruments) || (row.whatsapp != null && typeof row.whatsapp !== 'string')) throw new Error('Format data siswa dari server tidak sesuai. Hubungi admin.')
  const instruments = row.instruments.map((relation) => {
    if (typeof relation.isPrimary !== 'boolean') throw new Error('Format instrumen siswa dari server tidak sesuai.')
    return { ...apiRecord(relation.instrument), isPrimary: relation.isPrimary }
  })
  const primary = instruments.filter((item) => item.isPrimary)
  const guardian = row.guardian ? guardianFromApi(row.guardian) : null
  if ((row.guardianId != null && !isApiUuid(row.guardianId)) || (row.guardianId || null) !== (guardian?.id || null) || new Set(instruments.map((item) => item.id)).size !== instruments.length) throw new Error('Relasi data siswa dari server tidak sesuai. Muat ulang data.')
  return {
    id: row.id, name: row.name, whatsapp: row.whatsapp || '', guardianId: guardian?.id || null, guardian,
    status: row.status, instruments, primaryInstrumentId: primary.length === 1 ? primary[0].id : '',
    instrument: primary.length === 1 ? primary[0].name : 'Instrumen utama belum ditetapkan',
  }
}

export async function getStudents(options = {}) {
  const rows = responseData(await api.get('/students', options))
  if (!Array.isArray(rows)) throw new Error('Format daftar siswa dari server tidak sesuai.')
  return rows.map(studentFromApi)
}
export async function getStudent(id, options = {}) {
  if (!isApiUuid(id)) throw new Error('Identitas siswa tidak valid. Muat ulang data.')
  return studentFromApi(responseData(await api.get(`/students/${encodeURIComponent(id)}`, options)))
}
export async function getStudentStatusHistory(id, options = {}) {
  if (!isApiUuid(id)) throw new Error('Identitas siswa tidak valid.')
  const rows = responseData(await api.get(`/students/${encodeURIComponent(id)}/status-history`, options))
  if (!Array.isArray(rows) || rows.some((row) => !isApiUuid(row.id) || !Object.hasOwn(studentStatusLabels, row.previousStatus) || !Object.hasOwn(studentStatusLabels, row.newStatus) || !Number.isFinite(Date.parse(row.createdAt)) || !isApiUuid(row.actor?.id) || typeof row.actor.name !== 'string' || (row.reason != null && typeof row.reason !== 'string'))) throw new Error('Format riwayat status siswa dari server tidak sesuai.')
  return rows.map(({ id, previousStatus, newStatus, reason, createdAt, actor }) => ({ id, previousStatus, newStatus, reason, createdAt, actor: { id: actor.id, name: actor.name } }))
}

export function studentToApiForm(student) {
  return { name: student?.name || '', instrument: student?.primaryInstrumentId || '', contactType: student?.guardianId ? 'guardian' : 'self', whatsapp: student?.whatsapp || '', guardianMode: 'existing', guardianId: student?.guardianId || '', guardianName: '', guardianPhone: '',
    ...(student ? { status: student.status, statusReason: '' } : {}),
  }
}

export function validateApiStudent(form, instruments, guardians, original) {
  const errors = {}, name = form.name.trim()
  if (name.length < 2 || name.length > 100) errors.name = 'Nama siswa harus terdiri dari 2–100 karakter.'
  const preservingInstrument = original && form.instrument === original.primaryInstrumentId
  if (!preservingInstrument && !instruments.some((row) => row.id === form.instrument && row.isActive)) errors.instrument = 'Pilih instrumen aktif yang tersedia dari server.'
  if (original?.instruments.length > 1 && !preservingInstrument) errors.instrument = 'Instrumen siswa dengan beberapa relasi belum dapat diubah melalui form ini.'
  if (original && form.status !== undefined) {
    if (!Object.hasOwn(studentStatusLabels, form.status)) errors.status = 'Pilih status siswa yang tersedia.'
    else if (form.status !== original.status && form.statusReason?.trim().length > 2000) errors.statusReason = 'Alasan maksimal 2.000 karakter.'
  }
  if (!['self', 'guardian'].includes(form.contactType)) errors.contactType = 'Pilih jenis kontak siswa.'
  if ((form.contactType === 'self' || form.whatsapp.trim()) && !normalizeTeacherWhatsapp(form.whatsapp)) errors.whatsapp = 'Masukkan nomor WhatsApp siswa yang valid dengan awalan 08, +62, atau 62.'
  if (form.contactType === 'guardian') {
    if (form.guardianMode === 'existing') {
      if (!isApiUuid(form.guardianId) || (!guardians.some((row) => row.id === form.guardianId) && original?.guardianId !== form.guardianId)) errors.guardianId = 'Pilih wali yang tersedia dari server.'
    } else if (form.guardianMode === 'new') {
      if (form.guardianName.trim().length < 2 || form.guardianName.trim().length > 100) errors.guardianName = 'Nama wali harus terdiri dari 2–100 karakter.'
      if (!normalizeTeacherWhatsapp(form.guardianPhone)) errors.guardianPhone = 'Masukkan nomor WhatsApp wali yang valid dengan awalan 08, +62, atau 62.'
    } else errors.guardianMode = 'Pilih Wali Terdaftar atau Wali Baru.'
  }
  return errors
}

export function studentPayload(form, guardianId = null) {
  return { name: form.name.trim(), instrumentIds: [form.instrument], guardianId: form.contactType === 'guardian' ? guardianId : null, whatsapp: form.whatsapp.trim() ? normalizeTeacherWhatsapp(form.whatsapp) : null }
}
export function studentPatch(original, form, guardianId = null) {
  const data = studentPayload(form, guardianId), patch = {}
  if (data.name !== original.name) patch.name = data.name
  if (data.whatsapp !== (original.whatsapp || null)) patch.whatsapp = data.whatsapp
  if (data.guardianId !== original.guardianId) patch.guardianId = data.guardianId
  if (form.instrument !== original.primaryInstrumentId) {
    if (original.instruments.length > 1) throw new Error('Perubahan instrumen multi-relasi belum didukung. Relasi lama dipertahankan.')
    patch.instrumentIds = data.instrumentIds
  }
  if (form.status !== undefined && form.status !== original.status) {
    patch.status = form.status
    const reason = form.statusReason?.trim()
    if (reason) patch.statusReason = reason
  }
  return patch
}

function uncertainStudentAction() {
  return Object.assign(new Error('Hasil tindakan belum dapat dipastikan. Buka ulang Detail Siswa untuk memeriksa status sebelum mencoba lagi.'), { uncertain: true })
}

export async function deleteStudent(id) {
  if (!isApiUuid(id)) throw new Error('Identitas siswa tidak valid. Muat ulang data.')
  const response = await api.delete(`/students/${encodeURIComponent(id)}`)
  if (response.status !== 204) throw uncertainStudentAction()
}

async function changeStudentStatus(id, status, reason = '') {
  if (!isApiUuid(id)) throw new Error('Identitas siswa tidak valid. Muat ulang data.')
  const statusReason = reason.trim()
  if (statusReason.length > 2000) throw new Error('Alasan maksimal 2.000 karakter.')
  const response = await api.patch(`/students/${encodeURIComponent(id)}`, {
    status, ...(statusReason ? { statusReason } : {}),
  })
  let student
  try { student = studentFromApi(responseData(response)) } catch { throw uncertainStudentAction() }
  if (student.id !== id || student.status !== status) throw uncertainStudentAction()
  return student
}

export const deactivateStudent = (id, reason) => changeStudentStatus(id, 'NONAKTIF', reason)
export const reactivateStudent = id => changeStudentStatus(id, 'AKTIF')

export function studentActionError(error, action) {
  const status = error.response?.status
  if (action === 'delete' && status === 409) {
    const message = error.response.data?.message
    const detail = typeof message === 'string' && message ? message + '. ' : ''
    return { error: detail + 'Data siswa tetap tersimpan. Pilih Nonaktifkan secara terpisah jika diperlukan.' }
  }
  if (status === 404) return { error: 'Data siswa tidak ditemukan. Tutup detail dan periksa daftar terbaru.' }
  if (error.uncertain || status >= 500 || !status && (error.request || error.code)) {
    return { error: uncertainStudentAction().message, uncertain: true }
  }
  return studentApiError(error)
}

export function studentApiError(error, mutation = false) {
  const status = error.response?.status
  let message
  if (!status && !error.request && !error.code) message = error.message || 'Data belum dapat diproses.'
  else if (!status) message = mutation ? 'Hasil penyimpanan belum dapat dipastikan karena koneksi terputus atau waktu koneksi habis. Periksa daftar sebelum mencoba menyimpan kembali.' : 'Tidak dapat memuat data. Periksa koneksi dan pastikan backend lokal berjalan.'
  else if (status === 401) message = 'Sesi Anda telah berakhir. Silakan masuk kembali.'
  else if (status === 403) message = 'Anda tidak memiliki izin untuk mengakses atau mengubah data ini.'
  else if (status === 404) message = 'Siswa atau wali tidak ditemukan. Muat ulang data sebelum mencoba kembali.'
  else if (status === 409) message = 'Data sudah terdaftar atau perubahan berkonflik dengan data server. Periksa kembali data yang dipilih.'
  else if (status === 400) message = error.response.data?.message || 'Data tidak valid. Periksa nama, instrumen, dan kontak siswa atau wali.'
  else if (status === 429) message = 'Terlalu banyak permintaan. Silakan coba kembali beberapa saat lagi.'
  else message = 'Server belum dapat memproses data. Silakan coba kembali.'
  return { error: message }
}

const duplicateResult = (guardian) => ({ error: 'Nomor WhatsApp wali sudah terdaftar. Periksa datanya sebelum memilih Gunakan Wali Ini.', duplicateGuardian: guardian })

// Two official requests are NOT atomic. onGuardianCreated retains the confirmed UUID
// in the open form before attempting the student request; no POST is retried here.
export async function saveStudentWithGuardian({ form, original = null, instruments, guardians, onGuardianCreated = () => {} }) {
  const errors = validateApiStudent(form, instruments, guardians, original)
  if (Object.keys(errors).length) return { errors }
  let guardian = null, created = null, mutation = false, stage = 'wali'
  try {
    if (form.contactType === 'guardian') {
      if (form.guardianMode === 'existing') guardian = await getGuardian(form.guardianId)
      else {
        const latest = await getGuardians()
        const duplicate = matchingGuardian(latest, form.guardianPhone)
        if (duplicate) return duplicateResult(duplicate)
        mutation = true
        try { guardian = await createGuardian(form) }
        catch (error) {
          if (error.response?.status === 409) {
            const duplicate = matchingGuardian(await getGuardians(), form.guardianPhone)
            if (duplicate) return duplicateResult(duplicate)
          }
          throw error
        }
        created = guardian
        onGuardianCreated(guardian)
      }
    }
    stage = 'siswa'; mutation = false
    const payload = original ? studentPatch(original, form, guardian?.id) : studentPayload(form, guardian?.id)
    if (original && !Object.keys(payload).length) return { student: original, unchanged: true }
    mutation = true
    const response = original ? await api.patch(`/students/${encodeURIComponent(original.id)}`, payload) : await api.post('/students', payload)
    const data = responseData(response)
    let student
    try { student = studentFromApi(data) } catch { throw new Error('Server menyatakan penyimpanan berhasil, tetapi format respons belum sesuai. Periksa daftar siswa sebelum mencoba lagi; jangan langsung mengulang penyimpanan.') }
    if (payload.status && student.status !== payload.status) throw uncertainStudentAction()
    return { student }
  } catch (error) {
    const result = studentApiError(error, mutation)
    if (created) result.error = `Wali ${created.name} berhasil dibuat dan tetap tersimpan. Penyimpanan siswa belum berhasil dikonfirmasi. Wali tersebut sudah dipilih pada form dan akan digunakan saat Anda mencoba kembali. ${result.error}`
    else if (stage === 'wali' && mutation && !error.response) result.error = `Hasil pembuatan wali belum dapat dipastikan. Periksa pilihan Wali Terdaftar sebelum mencoba lagi. ${result.error}`
    return { ...result, createdGuardian: created }
  }
}
