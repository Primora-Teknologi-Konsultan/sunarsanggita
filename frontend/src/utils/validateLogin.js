export function validateLogin({ username, password }) {
  const errors = {}
  if (!username.trim()) errors.username = 'Masukkan username Anda.'
  if (!password) errors.password = 'Masukkan password Anda.'
  return errors
}

export function validateTeacherLogin({ teacherCode, pin }) {
  const errors = {}
  if (!teacherCode.trim()) errors.teacherCode = 'Masukkan Kode Pengajar Anda.'
  else if (teacherCode.trim().length > 20) errors.teacherCode = 'Kode Pengajar maksimal 20 karakter.'
  if (!pin) errors.pin = 'Masukkan PIN Pengajar Anda.'
  else if (!/^\d{6}$/.test(pin)) errors.pin = 'PIN Pengajar harus terdiri dari enam digit angka.'
  return errors
}
