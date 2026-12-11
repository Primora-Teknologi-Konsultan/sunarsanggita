import { getSchedule, getSchedules, getScheduleHistory, getStudioCapacity, enrollmentRows, scheduleApiError } from '@/services/schedules'

export const SCHEDULE_READ_LIMITS = { concurrency: 3, details: 60, cacheEntries: 128, ttlMs: 60000 }
const canceled = () => Object.assign(new Error('Permintaan dibatalkan.'), { code: 'ERR_CANCELED' })

// A reader belongs to the mounted Admin schedule page only. Clear on logout/unmount;
// no storage, global cache, timers, polling, or mutation endpoints.
export function createScheduleReader() {
  const cache = new Map(), pending = new Map(), queue = []
  let running = 0
  function drain() {
    while (running < SCHEDULE_READ_LIMITS.concurrency && queue.length) {
      const job = queue.shift(); running++
      Promise.resolve().then(job.run).then(job.resolve, job.reject).finally(() => { running--; drain() })
    }
  }
  function enqueue(run) { return new Promise((resolve, reject) => { queue.push({ run, resolve, reject }); drain() }) }
  function read(key, fetcher, { signal, fresh = false } = {}) {
    if (signal?.aborted) return Promise.reject(canceled())
    if (fresh) cache.delete(key)
    const stored = cache.get(key)
    if (stored && stored.expiresAt > Date.now()) { cache.delete(key); cache.set(key, stored); return Promise.resolve(stored.value) }
    cache.delete(key)
    let entry = pending.get(key)
    if (!entry || entry.controller.signal.aborted) {
      entry = { controller: new AbortController(), consumers: new Set() }
      pending.set(key, entry)
      const current = entry
      entry.promise = enqueue(async () => {
        if (current.controller.signal.aborted) throw canceled()
        const value = await fetcher({ signal: current.controller.signal })
        if (current.controller.signal.aborted) throw canceled()
        cache.set(key, { value, expiresAt: Date.now() + SCHEDULE_READ_LIMITS.ttlMs })
        while (cache.size > SCHEDULE_READ_LIMITS.cacheEntries) cache.delete(cache.keys().next().value)
        return value
      }).finally(() => { if (pending.get(key) === current) pending.delete(key) })
      entry.promise.catch(() => {})
    }
    const current = entry
    return new Promise((resolve, reject) => {
      const consumer = {}; current.consumers.add(consumer)
      const cleanup = () => { signal?.removeEventListener('abort', abort); current.consumers.delete(consumer) }
      const abort = () => { cleanup(); if (!current.consumers.size) current.controller.abort(); reject(canceled()) }
      signal?.addEventListener('abort', abort, { once: true })
      current.promise.then((value) => { cleanup(); if (!signal?.aborted) resolve(value) }, (error) => { cleanup(); reject(error) })
    })
  }
  const detail = (id, options) => read(`detail:${id}`, (request) => getSchedule(id, request), options)
  return {
    detail,
    resource: read,
    metadata: (filters, options) => read('list:' + JSON.stringify([filters.from, filters.to, filters.teacherId || '', filters.studioId || '']), request => getSchedules(filters, request), options),
    history: (id, options) => read(`history:${id}`, (request) => getScheduleHistory(id, request), options),
    capacity: (date, startTime, { fresh = false, excludeScheduleId, ...options } = {}) => {
      const key = `capacity:${date}:${startTime}${excludeScheduleId ? ':' + excludeScheduleId : ''}`
      if (fresh) cache.delete(key)
      return read(key, (request) => getStudioCapacity(date, startTime, { ...request, excludeScheduleId }), options)
    },
    async load(filters, { signal } = {}) {
      const key = JSON.stringify([filters.from, filters.to, filters.teacherId || '', filters.studioId || ''])
      const slots = await read(`list:${key}`, (request) => getSchedules(filters, request), { signal })
      const batch = new AbortController()
      const abort = () => batch.abort()
      signal?.addEventListener('abort', abort, { once: true })
      if (signal?.aborted) batch.abort()
      let authError = null
      try {
        const results = await Promise.all(slots.slice(0, SCHEDULE_READ_LIMITS.details).map(async (slot) => {
          const previous = cache.get(`detail:${slot.scheduleId}`)?.value
          if (previous && previous.updatedAt !== slot.updatedAt) cache.delete(`detail:${slot.scheduleId}`)
          try { return { slot: await detail(slot.scheduleId, { signal: batch.signal }), state: 'ready' } }
          catch (error) {
            if ([401, 403].includes(error.response?.status)) { authError = error; batch.abort() }
            return { slot, state: 'error', error: scheduleApiError(error).error }
          }
        }))
        if (authError) throw authError
        if (batch.signal.aborted) throw canceled()
        const all = [...results, ...slots.slice(SCHEDULE_READ_LIMITS.details).map((slot) => ({ slot, state: 'limited' }))]
        return { slots, rows: all.flatMap(({ slot, state, error }) => enrollmentRows(slot, state, error)), failed: results.filter((row) => row.state === 'error').length, limited: Math.max(0, slots.length - SCHEDULE_READ_LIMITS.details) }
      } finally { signal?.removeEventListener('abort', abort) }
    },
    clear() { for (const entry of pending.values()) entry.controller.abort(); pending.clear(); cache.clear() },
  }
}
