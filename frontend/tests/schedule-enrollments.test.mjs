import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api } = await vite.ssrLoadModule('/src/services/api.js')
  const s = await vite.ssrLoadModule('/src/services/scheduleEnrollments.js')
  const c = await vite.ssrLoadModule('/src/services/scheduleCreation.js')
  const { scheduleFromApi } = await vite.ssrLoadModule('/src/services/schedules.js')
  const id = n => `92000000-0000-4000-8000-${String(n).padStart(12, '0')}`
  const rawStudent = () => ({ id: id(2), name: 'Siswa Tambahan Fixture', status: 'AKTIF', whatsapp: '6281200000001', guardianId: null, guardian: null, instruments: [{ isPrimary: true, instrument: { id: id(3), name: 'Piano', isActive: true } }] })
  const enrollment = (n = 1) => ({ id: id(100 + n), studentId: id(n), student: { id: id(n), name: `Siswa Fixture ${n}` }, scheduleId: id(10), confirmationStatus: 'MENUNGGU' })
  const rawSchedule = () => ({ id: id(10), teacherId: id(4), teacher: { id: id(4), user: { name: 'Pengajar Fixture' } }, instrumentId: id(3), instrument: { id: id(3), name: 'Piano' }, startsAt: '2026-12-16T08:00:00+08:00', endsAt: '2026-12-16T09:00:00+08:00', updatedAt: '2026-12-08T00:00:00Z', capacity: 2, _count: { enrollments: 1 }, status: 'DIBUKA', locationType: 'STUDIO', studioId: id(5), studio: { id: id(5), name: 'Studio Fixture' }, enrollments: [enrollment()] })
  const schedule = scheduleFromApi(rawSchedule(), true)
  const student = { id: id(2), name: 'Siswa Tambahan Fixture', status: 'AKTIF', whatsapp: '6281200000001', instruments: [{ id: id(3) }], primaryInstrumentId: id(3) }
  assert.equal(s.canEnrollStudent(student, schedule), true)
  for (const status of ['CUTI', 'CALON', 'NONAKTIF', 'BERHENTI']) assert.equal(s.canEnrollStudent({ ...student, status }, schedule), false)
  assert.equal(s.canEnrollStudent({ ...student, id: id(1) }, schedule), false)
  assert.equal(s.canEnrollStudent({ ...student, instruments: [{ id: id(9) }] }, schedule), false)
  assert.equal(s.canEnrollStudent({ ...student, whatsapp: '' }, schedule), false)
  assert.equal(s.canEnrollStudent({ ...student, primaryInstrumentId: id(9) }, schedule), true, 'Existing secondary instrument relation is supported, without changing primary')
  assert.equal(s.canEnrollStudent(student, { ...schedule, enrollments: [{ ...enrollment(2), confirmationStatus: 'DIBATALKAN' }] }), false, 'Reactivation not offered')
  const catalogs = { students: [student], instruments: [{ id: id(3), isActive: true }], teachers: [{ id: id(4), isActive: true, userIsActive: true, instrumentIds: [id(3)], studioIds: [id(5)] }], studios: [{ id: id(5), isActive: true, maxCapacity: 6 }] }
  const form = { ...c.emptyApiScheduleForm(), studentId: id(2), instrumentId: id(3), teacherId: id(4), studioId: id(5), date: '2026-12-16', startTime: '08:00', durationMinutes: '60', capacity: '2' }
  assert.deepEqual(c.validateScheduleCreation(form, catalogs), {})
  assert.equal(c.scheduleCreationPayload(form, catalogs).capacity, 2)
  for (const capacity of ['', '0', '-1', '1.5', '7', '2147483648']) assert.ok(c.validateScheduleCreation({ ...form, capacity }, catalogs).capacity)
  assert.deepEqual(c.validateScheduleCreation({ ...form, locationType: 'VISIT', studioId: '', visitAddress: 'Alamat Visit Fixture', capacity: '8' }, catalogs), {})
  console.log('PASS adjustable class capacity, physical limit vs Visit, active-student enrollment rules, primary/secondary instrument relations and excluded duplicate/canceled enrollments')
  const calls = []; let mode = 'success', postFailure = null, malformed = false
  api.defaults.adapter = async config => {
    calls.push({ method: config.method, url: config.url, payload: config.data ? JSON.parse(config.data) : null })
    let data
    if (config.url === `/schedules/${id(10)}`) {
      data = rawSchedule()
      if (mode === 'changed') data.startsAt = '2026-12-16T07:30:00+08:00'
      if (mode === 'closed') data.status = 'DITUTUP'
      if (mode === 'full') data.enrollments.push(enrollment(3))
      if (mode === 'duplicate') data.enrollments.push(enrollment(2))
      if (mode === 'canceled') data.enrollments.push({ ...enrollment(2), confirmationStatus: 'DIBATALKAN' })
    } else if (config.url === `/students/${id(2)}`) { data = rawStudent(); if (mode === 'inactive') data.status = 'CUTI'; if (mode === 'instrument') data.instruments[0].instrument.id = id(9) }
    else if (config.url === `/schedules/${id(10)}/enrollments` && config.method === 'post') {
      if (postFailure) throw Object.assign(new Error('Fixture'), postFailure === 'network' ? { config, request: {}, code: 'ECONNABORTED' } : { config, response: { status: postFailure, data: { message: 'Penolakan pendaftaran fixture' } } })
      data = malformed ? {} : enrollment(2)
    } else throw new Error('Unsupported endpoint')
    return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } }
  }
  for (const value of ['changed', 'closed', 'full', 'inactive', 'instrument', 'canceled']) {
    mode = value; const before = calls.length; const result = await s.addStudentToSchedule(schedule, id(2)); assert.ok(result.error); assert.ok(calls.slice(before).every(x => x.method === 'get'))
  }
  mode = 'duplicate'; const before = calls.length
  const duplicate = await s.addStudentToSchedule(schedule, id(2)); assert.ok(duplicate.observed); assert.equal(duplicate.registered.enrollmentId, id(102)); assert.ok(calls.slice(before).every(x => x.method === 'get'))
  mode = 'success'
  const result = await s.addStudentToSchedule(schedule, id(2)); assert.equal(result.registered.enrollmentId, id(102))
  assert.deepEqual(calls.at(-1), { method: 'post', url: `/schedules/${id(10)}/enrollments`, payload: { studentId: id(2), type: 'REGULER' } })
  for (const status of [400, 401, 403, 404, 409, 429, 500, 'network']) {
    postFailure = status; const n = calls.length; const failure = await s.addStudentToSchedule(schedule, id(2)); assert.ok(failure.error); assert.equal(Boolean(failure.uncertain), status === 500 || status === 'network'); assert.equal(calls.slice(n).filter(x => x.method === 'post').length, 1)
  }
  postFailure = null; malformed = true; assert.ok((await s.addStudentToSchedule(schedule, id(2))).uncertain)
  let read = await s.inspectEnrollment(id(10), id(2)); assert.equal(read.registered, null); assert.equal(read.canTry, true)
  mode = 'duplicate'; read = await s.inspectEnrollment(id(10), id(2)); assert.equal(read.registered.enrollmentId, id(102)); assert.equal(read.canTry, false)
  mode = 'full'; assert.equal((await s.inspectEnrollment(id(10), id(2))).canTry, false)
  assert.ok(calls.every(x => x.method === 'get' || x.url.endsWith('/enrollments')), 'Never create another slot or alter existing session/enrollments')
  console.log('PASS fresh-session/student preflight, no-op existing registration, single enrollment POST, no automatic retries, safe partial-failure/timeout reconciliation and no slot/PATCH/DELETE mutation')
} finally { await vite.close() }
