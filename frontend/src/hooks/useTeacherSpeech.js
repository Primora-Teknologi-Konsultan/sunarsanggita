import { useEffect, useRef, useState } from 'react'
import { indonesianVoice, observeSpeechVoices, readSummary, speechSupported } from '@/services/speech'

export function useTeacherSpeech(text) {
  const [supported] = useState(() => speechSupported())
  const [voiceAvailable, setVoiceAvailable] = useState(() => Boolean(indonesianVoice()))
  const [speaking, setSpeaking] = useState(false)
  const [error, setError] = useState('')
  const playback = useRef(null)
  useEffect(() => observeSpeechVoices(voice => setVoiceAvailable(Boolean(voice))), [])
  function stop() {
    playback.current?.cancel()
    playback.current = null
    setSpeaking(false)
  }
  // Cancel old speech when schedule data changes or this page unmounts.
  useEffect(() => () => { playback.current?.cancel(); playback.current = null; setSpeaking(false) }, [text])
  function toggle() {
    if (speaking || playback.current) { stop(); return }
    setError('')
    try {
      setSpeaking(true)
      playback.current = readSummary(text, {
        onEnd: () => { playback.current = null; setSpeaking(false) },
        onError: message => { playback.current = null; setSpeaking(false); setError(message) },
      })
    } catch (cause) {
      setSpeaking(false)
      setError(cause.message || 'Pembacaan suara tidak tersedia.')
    }
  }
  const notice = supported && !voiceAvailable ? 'Suara Indonesia belum tersedia. Pembacaan mengikuti suara perangkat.' : ''
  return { supported, speaking, error, notice, toggle, stop }
}
