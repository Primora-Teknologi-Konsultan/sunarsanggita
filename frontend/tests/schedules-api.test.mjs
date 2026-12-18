import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api, setAccessToken, clearAccessToken } = await vite.ssrLoadModule('/src/services/api.js')
  const service = await vite.ssrLoadModule('/src/services/schedules.js')
  const dates = await vite.ssrLoadModule('/src/utils/scheduleDates.js')
  const { createScheduleReader, SCHEDULE_READ_LIMITS } = await vite.ssrLoadModule('/src/services/scheduleReader.js')
  const uuid = (n) => '80000000-0000-4000-8000-' + String(n).padStart(12, '0')
  const base = (n = 1) => ({ id: uuid(n), startsAt: '2026-12-08T00:00:00.000Z', endsAt: '2026-12-08T01:00:00.000Z', updatedAt: '2026-12-08T00:00:00.000Z', status: 'DIBUKA', capacity: 4, teacherId: uuid(90), teacher: { id: uuid(90), user: { name: 'Pengajar Fixture' } }, instrumentId: uuid(91), instrument: { id: uuid(91), name: 'Piano Fixture' }, locationType: 'STUDIO', studioId: uuid(92), studio: { id: uuid(92), name: 'Studio Fixture' }, _count: { enrollments: 2 } })
  const enrollment = (n, scheduleId) => ({ id: uuid(100 + n), scheduleId, studentId: uuid(200 + n), student: { id: uuid(200 + n), name: `Siswa Fixture ${n}` }, confirmationStatus: n === 2 ? 'DIBATALKAN' : 'MENUNGGU' })
  const detail = (n = 1) => { const row = base(n); return { ...row, enrollments: [enrollment(n, row.id), enrollment(n + 1, row.id)] } }
  let count = 2, failingId = null, failStatus = 500, hold = false, holdDetailOnly = false, releases = [], active = 0, peak = 0
  const calls = []
  setAccessToken('fixture-access-token')
  api.defaults.adapter = async (config) => {
    assert.equal(config.method, 'get', 'Schedule reader must never mutate')
    assert.equal(config.headers.get('Authorization'), 'Bearer fixture-access-token')
    calls.push({ url: config.url, params: config.params, signal: config.signal })
    active++; peak = Math.max(peak, active)
    try {
      if (hold && (!holdDetailOnly || config.url !== '/schedules')) await new Promise((resolve, reject) => {
        const abort = () => reject(Object.assign(new Error('Canceled'), { code: 'ERR_CANCELED', config }))
        config.signal?.addEventListener('abort', abort, { once: true })
        releases.push(() => { config.signal?.removeEventListener('abort', abort); resolve() })
        if (config.signal?.aborted) abort()
      })
      let data
      if (config.url === '/schedules') data = Array.from({ length: count }, (_, i) => base(i + 1))
      else if (config.url.endsWith('/history')) data = [{ id: uuid(900), action: 'DIUBAH', createdAt: base().startsAt, reason: 'Alasan fixture', actor: { name: 'Admin Fixture' } }]
      else if (config.url === '/capacity/studios') data = { ...config.params, endTime: '08:30', studios: [{ studioId: uuid(92), name: 'Studio Fixture', used: 5, capacity: 8, remaining: 3, isFull: false }] }
      else {
        const id = config.url.split('/').at(-1)
        if (id === failingId) throw Object.assign(new Error('Fixture request failure'), { config, response: { status: failStatus, data: {} } })
        data = detail(Number(id.slice(-12)))
      }
      return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } }
    } finally { active-- }
  }
  const mapped = service.scheduleFromApi(detail(), true), rows = service.enrollmentRows(mapped)
  assert.equal(rows.length, 1); assert.equal(rows[0].id, uuid(101))
  assert.equal(mapped.enrollments[1].confirmationStatus, 'DIBATALKAN', 'Inactive history is preserved in detail')
  const shared = detail(); shared.enrollments[1].confirmationStatus = 'DIKONFIRMASI'
  const sharedRows = service.enrollmentRows(service.scheduleFromApi(shared, true))
  assert.equal(sharedRows.length, 2); assert.equal(sharedRows[0].scheduleId, sharedRows[1].scheduleId); assert.notEqual(sharedRows[0].id, sharedRows[1].id)
  assert.equal(mapped.classUsed, 1); assert.equal(mapped.classRemaining, 3)
  assert.equal(service.apiScheduleStatistics([mapped], '2026-12-08').total, 1)
  const empty = service.enrollmentRows(service.scheduleFromApi({ ...base(), enrollments: [] }, true))[0]
  assert.equal(empty.id, base().id); assert.equal(empty.studentId, null); assert.equal(empty.rowType, 'empty')
  const unavailable = service.enrollmentRows(service.scheduleFromApi(base()), 'error', 'Fixture error')[0]
  assert.equal(unavailable.rowType, 'unavailable'); assert.equal(unavailable.enrollmentId, null)
  assert.throws(() => service.scheduleFromApi({ ...detail(), teacherId: 'dummy-teacher' }, true))
  assert.throws(() => service.scheduleFromApi({ ...detail(), enrollments: [enrollment(1, uuid(9))] }, true))
  console.log('PASS slot vs enrollment IDs, shared/empty/error rows, canceled enrollment, unique-slot statistics and relation validation')

  const visit = service.scheduleFromApi({ ...detail(), locationType: 'VISIT', studioId: null, studio: null, visitAddress: 'Alamat Visit Fixture', visitNotes: 'Catatan fixture' }, true)
  assert.equal(visit.locationType, 'visit'); assert.equal(visit.locationNotes, 'Catatan fixture')
  assert.equal(dates.scheduleDate('2026-12-08T16:30:00Z'), '2026-12-09')
  assert.equal(dates.scheduleTime('2026-12-08T16:30:00Z'), '00:30')
  assert.equal(dates.scheduleWeekday('2026-12-09'), 3)
  const boundary = dates.scheduleCapacityInterval({ startsAt: '2026-12-08T15:45:00Z' })
  assert.deepEqual(boundary, { date: '2026-12-08', startTime: '23:30', endTime: '00:00', endDate: '2026-12-09' })
  assert.equal(dates.validScheduleDate('2026-02-30'), false)
  assert.equal(dates.scheduleRange('2026-12-08').first, '2026-12-07')
  assert.equal(dates.scheduleRange('2026-12-08').to, '2026-12-13T23:59:59.999+08:00')
  for (const timezone of ['UTC', 'America/Los_Angeles', 'Asia/Jakarta']) {
    process.env.TZ = timezone
    assert.equal(dates.scheduleDate('2026-12-08T16:30:00Z'), '2026-12-09')
    assert.equal(dates.scheduleRange('2026-12-09', 'day').from, '2026-12-09T00:00:00+08:00')
  }
  const query = { ...dates.scheduleRange('2026-12-08'), teacherId: uuid(90), studioId: uuid(92), search: 'not sent', instrumentId: uuid(91), page: 99 }
  await service.getSchedules(query)
  assert.deepEqual(Object.keys(calls.at(-1).params).sort(), ['from', 'studioId', 'teacherId', 'to'])
  assert.throws(() => service.scheduleQuery({ ...query, teacherId: 'dummy-id' }))
  assert.equal(service.filterApiScheduleRows(rows, { day: 2, search: 'SISWA FIXTURE 1', studio: '', instrument: uuid(91) }).length, 1)
  assert.equal(service.filterApiScheduleRows(rows, { day: 3, search: '', studio: '', instrument: '' }).length, 0)
  console.log('PASS explicit WITA date boundaries across device timezones, Visit mapping, supported query whitelist and client filters')

  const reader = createScheduleReader(), options = dates.scheduleRange('2026-12-08')
  const start = calls.length
  const loaded = await reader.load(options)
  assert.equal(loaded.rows.length, 2)
  assert.equal(calls.length - start, 3)
  await Promise.all([reader.detail(uuid(1)), reader.detail(uuid(1)), reader.load(options)])
  assert.equal(calls.length - start, 3)
  await Promise.all([reader.capacity('2026-12-08', '08:00'), reader.capacity('2026-12-08', '08:00')])
  assert.equal(calls.filter((x) => x.url === '/capacity/studios').length, 1)
  assert.equal((await reader.history(uuid(1)))[0].action, 'DIUBAH')
  reader.clear()
  count = 4; failingId = uuid(2)
  const partial = await reader.load(options)
  assert.equal(partial.failed, 1); assert.ok(partial.rows.some((row) => row.scheduleId === failingId && row.detailState === 'error'))
  const failedCalls = calls.length; failingId = null
  assert.equal((await reader.load(options)).failed, 0)
  assert.equal(calls.length - failedCalls, 1, 'Retry must only request failed detail; successful data is cached')
  reader.clear(); count = SCHEDULE_READ_LIMITS.details + 2
  const limitedStart = calls.length
  const limited = await reader.load(options)
  assert.equal(limited.limited, 2)
  assert.equal(calls.length - limitedStart, SCHEDULE_READ_LIMITS.details + 1)
  assert.equal(limited.slots.length, count)
  assert.equal(limited.rows.filter((row) => row.detailState === 'limited').length, 2)
  assert.ok(peak <= SCHEDULE_READ_LIMITS.concurrency)
  console.log('PASS N+1 deduplication, cached Detail/history/capacity, failed-only retries and bounded automatic fanout/concurrency')

  let finishOld, startedOld
  const oldStarted = new Promise(resolve => { startedOld = resolve })
  const capacityKey = 'capacity:2026-12-08:08:30'
  const oldCapacity = reader.resource(capacityKey, () => {
    startedOld()
    return new Promise(resolve => { finishOld = resolve })
  }).catch(error => error)
  await oldStarted
  reader.clear()
  assert.equal(await reader.resource(capacityKey, async () => 1), 1)
  finishOld(2)
  assert.equal((await oldCapacity).code, 'ERR_CANCELED')
  assert.equal(await reader.resource(capacityKey, async () => 99), 1, 'Late capacity response must not replace current cache')
  console.log('PASS invalidation rejects late capacity responses without overwriting the fresh count')


  reader.clear(); hold = true; releases = []
  const abort1 = new AbortController(), abort2 = new AbortController()
  const first = reader.detail(uuid(1), { signal: abort1.signal }).catch((error) => error)
  const second = reader.detail(uuid(1), { signal: abort2.signal })
  await new Promise((resolve) => setImmediate(resolve))
  const sharedSignal = calls.at(-1).signal
  abort1.abort(); assert.equal(sharedSignal.aborted, false)
  hold = false; releases.splice(0).forEach((release) => release())
  assert.equal((await first).code, 'ERR_CANCELED'); assert.equal((await second).scheduleId, uuid(1))
  reader.clear(); hold = true; releases = []
  const abortAll = new AbortController()
  const aborted = reader.detail(uuid(2), { signal: abortAll.signal }).catch((error) => error)
  await new Promise((resolve) => setImmediate(resolve)); abortAll.abort()
  assert.equal((await aborted).code, 'ERR_CANCELED'); assert.equal(calls.at(-1).signal.aborted, true)
  hold = false; releases.splice(0).forEach((release) => release()); reader.clear()
  assert.equal((await reader.detail(uuid(2))).scheduleId, uuid(2))
  reader.clear(); hold = true; holdDetailOnly = true; releases = []; count = 6
  const abortScope = new AbortController(), beforeScope = calls.length
  const scope = reader.load(options, { signal: abortScope.signal }).catch((error) => error)
  for (let i = 0; i < 10 && releases.length < 3; i++) await new Promise((resolve) => setImmediate(resolve))
  assert.equal(releases.length, 3, 'Only three detail requests may run before any are released')
  abortScope.abort(); assert.equal((await scope).code, 'ERR_CANCELED')
  assert.equal(calls.slice(beforeScope).filter((row) => row.url !== '/schedules').length, 3, 'Queued detail requests must not start after scope cancellation')
  hold = false; holdDetailOnly = false; releases.splice(0).forEach((release) => release()); reader.clear()
  const anotherSession = createScheduleReader(), beforeNewSession = calls.length
  await anotherSession.detail(uuid(2)); assert.equal(calls.length, beforeNewSession + 1)
  reader.clear(); count = 0; assert.deepEqual((await reader.load(options)).rows, [])
  for (const status of [400, 401, 403, 404, 429, 500]) assert.ok(service.scheduleApiError({ response: { status } }).error)
  assert.ok(service.scheduleApiError({ request: {}, code: 'ERR_NETWORK' }).error.includes('koneksi'))
  reader.clear(); anotherSession.clear(); clearAccessToken()
  console.log('PASS shared-request abort isolation, last-consumer cancellation, clean retry, page/session cache separation, empty/auth/network states; GET only')
} finally { await vite.close() }
