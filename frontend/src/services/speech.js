// Adapter browser speech, independent from schedule selectors and any future AI API.
export function speechSupported(browser = globalThis.window) {
  return Boolean(browser?.speechSynthesis && browser?.SpeechSynthesisUtterance)
}
export function readSummary(text, { onEnd, onError } = {}, browser = globalThis.window) {
  if (!speechSupported(browser)) throw new Error('Browser ini belum mendukung pembacaan suara. Seluruh jadwal tetap tersedia dalam teks.')
  const engine = browser.speechSynthesis
  const utterance = new browser.SpeechSynthesisUtterance(text)
  utterance.lang = 'id-ID'
  const voice = engine.getVoices().find((item) => item.lang.toLowerCase().replace('_', '-').startsWith('id'))
  if (voice) utterance.voice = voice
  let active = true
  utterance.onend = () => { if (active) { active = false; onEnd?.() } }
  utterance.onerror = (event) => { if (active) { active = false; onError?.(event.error === 'not-allowed' ? 'Browser tidak mengizinkan pembacaan suara. Coba tekan Dengarkan Ringkasan kembali.' : 'Pembacaan suara tidak dapat diselesaikan. Jadwal tetap dapat dibaca sebagai teks.') } }
  engine.cancel()
  try { engine.speak(utterance) } catch (error) { active = false; engine.cancel(); throw error }
  return { cancel() { if (active) { active = false; utterance.onend = null; utterance.onerror = null; engine.cancel() } } }
}
