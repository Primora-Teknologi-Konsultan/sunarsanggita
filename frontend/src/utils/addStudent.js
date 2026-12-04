import { instrumentOptions } from '@/data/lessonSchedules'
import { normalizeMobilePhone, validateMobilePhone } from '@/utils/phone'

// Normalisasi lokal, bukan verifikasi nomor aktif atau keanggotaan WhatsApp.
export const normalizeStudentPhone = normalizeMobilePhone

export function validateStudent(form) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Nama siswa wajib diisi.'
  if (!instrumentOptions.includes(form.instrument)) errors.instrument = 'Pilih instrumen.'
  const phoneError = validateMobilePhone(form.parentPhone, 'Nomor HP orang tua/kontak wajib diisi.')
  if (phoneError) errors.parentPhone = phoneError
  return errors
}

export function prepareStudent(form, id) {
  const errors = validateStudent(form)
  if (Object.keys(errors).length) return { errors }
  return { student: { id, name: form.name.trim(), instrument: form.instrument, parentPhone: normalizeStudentPhone(form.parentPhone) } }
}
