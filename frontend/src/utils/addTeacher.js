import { instrumentNames, physicalStudioNames } from '@/data/musicCatalog'
import { normalizeMobilePhone, validateMobilePhone } from '@/utils/phone'
import { initialStudios } from '@/data/studios'

export function validateTeacher(form, catalogs = {}) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Nama pengajar wajib diisi.'
  for (const [key, catalog, label] of [['instruments', catalogs.instruments || instrumentNames, 'instrumen'], ['studios', catalogs.studios || physicalStudioNames, 'studio']]) {
    const values = form[key]
    if (!Array.isArray(values) || !values.length) errors[key] = `Pilih minimal satu ${label}.`
    else if (values.some((item) => !catalog.includes(item)) || new Set(values).size !== values.length) errors[key] = `Pilihan ${label} harus valid dan tidak boleh duplikat.`
  }
  const phoneError = validateMobilePhone(form.phone, 'Nomor HP pengajar wajib diisi.')
  if (phoneError) errors.phone = phoneError
  return errors
}

export function prepareTeacher(form, teachers, createId = () => `teacher-local-${crypto.randomUUID()}`, studios = initialStudios) {
  const errors = validateTeacher(form, { studios: studios.map((studio) => studio.name) })
  if (Object.keys(errors).length) return { errors }
  const nextNumber = Math.max(0, ...teachers.map((row) => Number(/^PG(\d+)$/.exec(row.accountId)?.[1] || 0))) + 1
  const id = createId()
  if (teachers.some((teacher) => teacher.id === id)) throw new Error('ID pengajar sudah digunakan.')
  return { teacher: { id, accountId: `PG${String(nextNumber).padStart(3, '0')}`, name: form.name.trim(),
    instruments: [...form.instruments], studios: [...form.studios], studioIds: form.studios.map((name) => studios.find((studio) => studio.name === name).id), phone: normalizeMobilePhone(form.phone),
    pendingInstrumentNames: [], pendingStudioNames: [] } }
}
