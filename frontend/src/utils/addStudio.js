function duplicateKey(value) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID')
}

export function validateStudio(form, studios) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'Nama studio wajib diisi.'
  else if (duplicateKey(form.name) === 'visit') errors.name = 'Visit adalah jenis lokasi les dan tidak dapat menjadi nama studio.'
  if (!form.location.trim()) errors.location = 'Lokasi studio wajib diisi.'
  if (!errors.name && !errors.location && studios.some((studio) => duplicateKey(studio.name) === duplicateKey(form.name) && duplicateKey(studio.location) === duplicateKey(form.location))) {
    errors.name = 'Studio dengan nama dan lokasi yang sama sudah terdaftar.'
  }
  const capacity = String(form.maxCapacity).trim()
  if (!capacity) errors.maxCapacity = 'Kapasitas maksimal wajib diisi.'
  else if (!/^\d+$/.test(capacity) || !Number.isSafeInteger(Number(capacity)) || Number(capacity) < 1) errors.maxCapacity = 'Kapasitas maksimal harus bilangan bulat positif, minimal 1.'
  return errors
}

export function prepareStudio(form, studios, createId = () => `studio-local-${crypto.randomUUID()}`) {
  const errors = validateStudio(form, studios)
  if (Object.keys(errors).length) return { errors }
  const id = createId()
  if (studios.some((studio) => studio.id === id)) throw new Error('ID studio sudah digunakan.')
  return { studio: { id, name: form.name.trim(), location: form.location.trim(), maxCapacity: Number(form.maxCapacity) } }
}
