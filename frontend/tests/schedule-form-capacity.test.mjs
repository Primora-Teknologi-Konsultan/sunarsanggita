import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const c = await vite.ssrLoadModule('/src/utils/creationCapacity.js')
  const { createScheduleReader } = await vite.ssrLoadModule('/src/services/scheduleReader.js')
  const { api } = await vite.ssrLoadModule('/src/services/api.js')
  const id = '93000000-0000-4000-8000-000000000001'
  const row = (used, remaining = 8 - used) => ({ studio: { capacity: 8, used, remaining, isFull: used >= 8 } })
  assert.deepEqual(c.summarizeCreationCapacity([row(2), row(5), row(3), row(6)], 8), { capacity: 8, used: 6, remaining: 2 })
  assert.equal(c.summarizeCreationCapacity([row(2), row(8)], 8).remaining, 0)
  assert.equal(c.summarizeCreationCapacity([row(9, 0)], 8).remaining, 0)
  assert.equal(c.summarizeCreationCapacity([row(2, 1)], 8).remaining, 1, 'Choose the conservative lower value if remaining is smaller')
  assert.throws(() => c.summarizeCreationCapacity([], 8))
  assert.throws(() => c.summarizeCreationCapacity([{ studio: null }], 8))
  assert.throws(() => c.summarizeCreationCapacity([row(2)], 7), /berubah/)
  assert.deepEqual(c.capacityChoiceOptions(3).map(x => x.value), ['1', '2', '3'])
  assert.equal(c.capacityChoiceOptions(0).length, 0)
  assert.equal(c.capacityChoiceOptions(2147483647).length, 51, 'Visit dropdown presets are not a new business maximum or a billion-element allocation')
  assert.equal(c.capacityChoiceOptions(2147483647).at(-1).value, 'custom')
  for (const n of ['', '0', '-1', '1.5', '4']) assert.equal(c.allowedCreationCapacity(n, 3), false)
  assert.equal(c.allowedCreationCapacity('3', 3), true)
  assert.equal(c.allowedCreationCapacity('75'), true)
  assert.equal(c.allowedCreationCapacity('2147483648'), false)
  const form = { locationType: 'STUDIO', date: '2026-12-15', startTime: '23:30', durationMinutes: '120', studioId: id }
  const studio = { id, maxCapacity: 8, isActive: true }
  const key = c.creationCapacityContext(form, studio)
  for (const [field, value] of [['date', '2026-12-16'], ['startTime', '23:00'], ['durationMinutes', '90']]) assert.notEqual(c.creationCapacityContext({ ...form, [field]: value }, studio), key)
  for (const changed of [{ ...form, date: '2026-02-30' }, { ...form, startTime: '23:15' }, { ...form, locationType: 'VISIT' }, { ...form, studioId: '' }]) assert.equal(c.creationCapacityContext(changed, studio), '')
  assert.doesNotMatch(c.scheduleFormMessage('API server POST GET enrollment'), /\b(API|server|POST|GET|enrollment)\b/)
  let calls = 0
  api.defaults.adapter = async config => {
    calls++; assert.equal(config.method, 'get')
    return { config, status: 200, headers: {}, data: { success: true, data: { ...config.params, endTime: '08:30', studios: [{ studioId: id, name: 'Studio Fixture', capacity: 8, used: calls, remaining: 8 - calls, isFull: false }] } } }
  }
  const reader = createScheduleReader()
  assert.equal((await reader.capacity('2026-12-15', '08:00')).studios[0].used, 1)
  await reader.capacity('2026-12-15', '08:00'); assert.equal(calls, 1)
  const [freshA, freshB] = await Promise.all([reader.capacity('2026-12-15', '08:00', { fresh: true }), reader.capacity('2026-12-15', '08:00', { fresh: true })])
  assert.equal(calls, 2); assert.equal(freshA.studios[0].used, 2); assert.equal(freshB.studios[0].used, 2)
  assert.equal((await reader.capacity('2026-12-15', '08:00')).studios[0].used, 2)
  reader.clear()
  console.log('PASS full-duration minimum capacity, incomplete/stale/full preview, conservative bounds, Visit presets/custom range, explicit WITA context, UI wording and fresh GET retry with deduplication')
} finally { await vite.close() }
