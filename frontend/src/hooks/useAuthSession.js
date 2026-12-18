import { useCallback, useEffect, useRef, useState } from 'react'
import { clearAccessToken, onSessionExpired } from '@/services/api'
import { restoreSession } from '@/services/auth'

const expiredMessage = 'Sesi Anda telah berakhir. Silakan masuk kembali.'

export function useAuthSession() {
  const [user, setUser] = useState(null)
  const [sessionMessage, setSessionMessage] = useState('')
  const [restoring, setRestoring] = useState(true)
  const [restoreError, setRestoreError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const restoreRequest = useRef(null)
  const expire = useCallback(() => {
    clearAccessToken()
    setUser(null)
    restoreRequest.current?.abort()
    setRestoring(false)
    setRestoreError('')
    setSessionMessage(expiredMessage)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    restoreRequest.current = controller
    void restoreSession(controller.signal).then(result => {
      if (controller.signal.aborted || !result) return
      setUser(result.user || null)
      setRestoreError(result.error || '')
      if (result.invalid) setSessionMessage(expiredMessage)
      setRestoring(false)
    })
    return () => controller.abort()
  }, [attempt])

  function retryRestore() {
    restoreRequest.current?.abort()
    setRestoreError('')
    setRestoring(true)
    setAttempt(previous => previous + 1)
  }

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

  const onLogin = useCallback((profile) => {
    restoreRequest.current?.abort()
    setSessionMessage('')
    setRestoreError('')
    setRestoring(false)
    setUser(profile)
  }, [])
  const onLogout = useCallback(() => {
    restoreRequest.current?.abort()
    clearAccessToken()
    setRestoreError('')
    setRestoring(false)
    setUser(null)
    setSessionMessage('')
  }, [])
  return { user, onLogin, onLogout, sessionMessage, restoring, restoreError, retryRestore }
}
