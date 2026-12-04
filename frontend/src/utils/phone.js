export function normalizeMobilePhone(value) {
  const compact = value.trim().replace(/[\s-]/g, '')
  return compact.startsWith('+62') ? `0${compact.slice(3)}` : compact
}

export function validateMobilePhone(value, requiredMessage) {
  if (!value.trim()) return requiredMessage
  if (!/^[+\d\s-]+$/.test(value) || !/^08[1-9]\d{7,10}$/.test(normalizeMobilePhone(value))) {
    return 'Masukkan nomor seluler Indonesia yang wajar, misalnya 0823 0000 8888 atau +62 823 0000 8888.'
  }
  return ''
}
