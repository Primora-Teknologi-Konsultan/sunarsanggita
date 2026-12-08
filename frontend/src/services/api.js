import axios from 'axios'

// Token hanya berada di memori modul, tidak dipersistenkan ke browser storage.
let accessToken = null
let sessionExpiredHandler = null

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || undefined,
  timeout: 15000,
  headers: { Accept: 'application/json' },
})

export function setAccessToken(token) { accessToken = token }
export function clearAccessToken() { accessToken = null }

export function onSessionExpired(handler) {
  sessionExpiredHandler = handler
  return () => { if (sessionExpiredHandler === handler) sessionExpiredHandler = null }
}

api.interceptors.request.use((config) => {
  if (accessToken && config.url !== '/auth/login') config.headers.set('Authorization', `Bearer ${accessToken}`)
  return config
})

api.interceptors.response.use((response) => response, (error) => {
  // Request lama tidak boleh mengakhiri sesi baru. Login gagal bukan sesi kedaluwarsa.
  const requestToken = error.config?.headers?.get?.('Authorization')
  if (error.response?.status === 401 && accessToken &&
      requestToken === `Bearer ${accessToken}` && !error.config?.skipSessionInvalidation) {
    clearAccessToken()
    sessionExpiredHandler?.()
  }
  return Promise.reject(error)
})
