import { useEffect, useRef, useState } from 'react'
import { readSummary, speechSupported } from '@/services/speech'

export function useTeacherSpeech(text) {
  const [supported] = useState(() => speechSupported())
  const [speaking, setSpeaking] = useState(false)
  const [error, setError] = useState('')
  const playback = useRef(null)
  function stop() {
    playback.current?.cancel()
    playback.current = null
    setSpeaking(false)
  }
  // Also cancel stale summaries when the underlying shared schedule changes.
  useEffect(() => () => { playback.current?.cancel(); playback.current = null; setSpeaking(false) }, [text])
  function toggle() {
    if (speaking || playback.current) { stop(); return }
    setError('')
    try {
      setSpeaking(true)
      playback.current = readSummary(text, {
        onEnd: () => { playback.current = null; setSpeaking(false) },
        onError: (message) => { playback.current = null; setSpeaking(false); setError(message) },
      })
    } catch (cause) {
      setSpeaking(false)
      setError(cause.message || 'Pembacaan suara tidak tersedia.')
    }
  }
  return { supported, speaking, error, toggle, stop }
}
