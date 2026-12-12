// Hanya dipakai konfigurasi Vite; default development tidak masuk bundle browser.
export function resolveApiBaseUrl(value, { production = false } = {}) {
  const configured = value?.trim() || ''
  if (!production) return configured || 'http://localhost:3000/api'
  if (configured && configured !== '/api' && configured !== '/api/') {
    throw new Error('VITE_API_BASE_URL production harus /api pada domain yang sama. URL localhost atau URL tanpa prefix /api tidak diizinkan.')
  }
  return '/api'
}
