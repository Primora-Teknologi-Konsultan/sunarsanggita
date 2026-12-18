import axios from 'axios'

const sessionKey = 'sunar-access-token'
let accessToken = null
let sessionVersion = 0
let sessionExpiredHandler = null

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 15000,
  headers: { Accept: 'application/json' },
})

export const getSessionVersion = () => sessionVersion

export function readSessionToken() {
  try { return sessionStorage.getItem(sessionKey) } catch { return null }
}

export function setAccessToken(token) {
  accessToken = token
  return ++sessionVersion
}

export function persistAccessToken(token) {
  try { sessionStorage.setItem(sessionKey, token) } catch { /* Sesi tetap berlaku dalam memori tab. */ }
}

export function clearAccessToken() {
  accessToken = null
  sessionVersion++
  try { sessionStorage.removeItem(sessionKey) } catch { /* Tidak ada penyimpanan yang dapat diakses. */ }
}

export function onSessionExpired(handler) {
  sessionExpiredHandler = handler
  return () => { if (sessionExpiredHandler === handler) sessionExpiredHandler = null }
}

api.interceptors.request.use((config) => {
  if (accessToken && config.url !== '/auth/login' && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${accessToken}`)
    config.authSessionVersion = sessionVersion
  }
  return config
}, undefined, { synchronous: true })

api.interceptors.response.use((response) => response, (error) => {
  // Request lama tidak boleh mengakhiri sesi baru. Login gagal bukan sesi kedaluwarsa.
  const requestToken = error.config?.headers?.get?.('Authorization')
  if (error.response?.status === 401 && accessToken &&
      error.config?.authSessionVersion === sessionVersion && requestToken === `Bearer ${accessToken}` && !error.config?.skipSessionInvalidation) {
    clearAccessToken()
    sessionExpiredHandler?.()
  }
  return Promise.reject(error)
})
