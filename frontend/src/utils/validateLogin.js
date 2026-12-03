export function validateLogin({ username, password }) {
  const errors = {}
  if (!username.trim()) errors.username = 'Masukkan username Anda.'
  if (!password) errors.password = 'Masukkan password Anda.'
  return errors
}
