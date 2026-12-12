// Browser speech stays independent from schedule data and any future AI API.
export function speechSupported(browser = globalThis.window) {
  const engine = browser?.speechSynthesis
  return Boolean(browser?.SpeechSynthesisUtterance && typeof engine?.speak === 'function' && typeof engine?.cancel === 'function' && typeof engine?.getVoices === 'function')
}

export function indonesianVoice(browser = globalThis.window) {
  if (!speechSupported(browser)) return null
  try {
    const voices = browser.speechSynthesis.getVoices()
    const language = voice => typeof voice?.lang === 'string' ? voice.lang.toLowerCase().replaceAll('_', '-') : ''
    return voices.find(voice => language(voice) === 'id-id') || voices.find(voice => language(voice) === 'id' || language(voice).startsWith('id-')) || null
  } catch { return null }
}

export function observeSpeechVoices(listener, browser = globalThis.window) {
  if (!speechSupported(browser)) { listener(null); return () => {} }
  const engine = browser.speechSynthesis
  let active = true
  const update = () => { if (active) listener(indonesianVoice(browser)) }
  let cleanup
  if (typeof engine.addEventListener === 'function') {
    engine.addEventListener('voiceschanged', update)
    cleanup = () => engine.removeEventListener('voiceschanged', update)
  } else {
    const previous = engine.onvoiceschanged
    const handler = event => { if (typeof previous === 'function') previous.call(engine, event); update() }
    engine.onvoiceschanged = handler
    cleanup = () => { if (engine.onvoiceschanged === handler) engine.onvoiceschanged = previous }
  }
  update()
  return () => { active = false; cleanup() }
}

export function readSummary(text, { onEnd, onError } = {}, browser = globalThis.window) {
  if (!speechSupported(browser)) throw new Error('Browser ini belum mendukung pembacaan suara. Seluruh jadwal tetap tersedia dalam teks.')
  const engine = browser.speechSynthesis
  const utterance = new browser.SpeechSynthesisUtterance(text)
  utterance.lang = 'id-ID'
  const voice = indonesianVoice(browser)
  if (voice) utterance.voice = voice
  let active = true
  utterance.onend = () => { if (active) { active = false; onEnd?.() } }
  utterance.onerror = event => { if (active) { active = false; onError?.(event.error === 'not-allowed' ? 'Browser tidak mengizinkan pembacaan suara. Coba tekan Dengarkan Ringkasan kembali.' : 'Pembacaan suara tidak dapat diselesaikan. Jadwal tetap dapat dibaca sebagai teks.') } }
  engine.cancel()
  try { engine.speak(utterance) } catch (error) { active = false; engine.cancel(); throw error }
  return { cancel() { if (active) { active = false; utterance.onend = null; utterance.onerror = null; engine.cancel() } } }
}
