import { useCallback, useEffect, useState } from 'react'
import { clearAccessToken, onSessionExpired } from '@/services/api'

// Tidak ada sesi persisten, refresh token, atau endpoint logout yang diada-adakan.
export function useAuthSession() {
  const [user, setUser] = useState(null)
  const [sessionMessage, setSessionMessage] = useState('')
  const expire = useCallback(() => {
    clearAccessToken()
    setUser(null)
    setSessionMessage('Sesi Anda telah berakhir. Silakan masuk kembali.')
  }, [])

  useEffect(() => onSessionExpired(expire), [expire])
  useEffect(() => {
    if (!user?.expiresAt) return
    let timer
    function checkExpiry() {
      const remaining = user.expiresAt - Date.now()
      if (remaining <= 0) expire()
      else timer = window.setTimeout(checkExpiry, Math.min(remaining, 2147483647))
    }
    checkExpiry()
    // Periksa juga setelah perangkat bangun dari sleep atau tab diaktifkan kembali.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && user.expiresAt <= Date.now()) expire()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [user, expire])

  const onLogin = useCallback((profile) => { setSessionMessage(''); setUser(profile) }, [])
  const onLogout = useCallback(() => {
    clearAccessToken()
    setUser(null)
    setSessionMessage('')
  }, [])
  return { user, onLogin, onLogout, sessionMessage }
}
