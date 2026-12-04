import axios from 'axios'

// Belum digunakan sampai kontrak REST API tersedia.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || undefined,
  timeout: 15000,
  headers: { Accept: 'application/json' },
})
