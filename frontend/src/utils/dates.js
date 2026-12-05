const timeZone = 'Asia/Jakarta'

export function dateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const part = (type) => parts.find((item) => item.type === type).value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function parseDate(key) {
  return new Date(`${key}T12:00:00+07:00`)
}

export function shiftDate(key, days) {
  const date = parseDate(key)
  date.setUTCDate(date.getUTCDate() + days)
  return dateKey(date)
}

export function formatDate(key, options = {}) {
  return new Intl.DateTimeFormat('id-ID', { timeZone, ...options }).format(parseDate(key))
}

export function monthDays(key) {
  const [year, month] = key.split('-').map(Number)
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  return { count, offset, prefix: `${year}-${String(month).padStart(2, '0')}` }
}

export function shiftMonth(key, delta) {
  const [year, month] = key.split('-').map(Number)
  return dateKey(new Date(Date.UTC(year, month - 1 + delta, 1, 5)))
}
