import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api } = await vite.ssrLoadModule('/src/services/api.js')
  const c = await vite.ssrLoadModule('/src/services/scheduleCreation.js')
  const uuid = (n) => `90000000-0000-4000-8000-${String(n).padStart(12, '0')}`
  const catalogs = { students: [{ id: uuid(1), name: 'Siswa Fixture', status: 'AKTIF', primaryInstrumentId: uuid(2), whatsapp: '6281200000001', guardian: null }], instruments: [{ id: uuid(2), name: 'Piano', isActive: true }], teachers: [{ id: uuid(3), userId: uuid(30), isActive: true, userIsActive: true, instrumentIds: [uuid(2)], studioIds: [uuid(4)] }], studios: [{ id: uuid(4), isActive: true }] }
  const form = { ...c.emptyApiScheduleForm(), capacity: '1', studentId: uuid(1), instrumentId: uuid(2), teacherId: uuid(3), studioId: uuid(4), date: '2026-12-15', startTime: '08:00', durationMinutes: '60' }
  assert.deepEqual(c.validateScheduleCreation(form, catalogs), {})
  for (const status of ['AKTIF', 'CALON', 'TRIAL_TERJADWAL', 'TRIAL_SELESAI', 'MENUNGGU_KEPUTUSAN', 'CUTI']) assert.ok(c.eligibleScheduleStudent({ status }))
  for (const status of ['NONAKTIF', 'BERHENTI', 'TIDAK_LANJUT']) assert.equal(c.eligibleScheduleStudent({ status }), false)
  assert.equal(c.availableScheduleTeachers(catalogs.students[0], catalogs)[0].id, uuid(3))
  assert.equal(c.availableScheduleTeachers(catalogs.students[0], { ...catalogs, teachers: [{ ...catalogs.teachers[0], userIsActive: false }] }).length, 0)
  assert.equal(c.availableScheduleStudios(uuid(30), catalogs).length, 0, 'Teacher profile UUID, never User UUID')
  assert.equal(c.changeScheduleCreationForm(form, 'studentId', '', catalogs).teacherId, '')
  assert.equal(c.changeScheduleCreationForm(form, 'studentId', '', catalogs).studioId, '')
  const visit = c.changeScheduleCreationForm(form, 'location', 'Visit', catalogs)
  assert.equal(visit.studioId, '')
  const visitForm = { ...visit, visitAddress: 'Alamat Visit Fixture', visitNotes: 'Catatan fixture' }
  const visitPayload = c.scheduleCreationPayload(visitForm, catalogs)
  assert.equal(visitPayload.studioId, null); assert.equal(visitPayload.visitNotes, 'Catatan fixture')
  const studioForm = c.changeScheduleCreationForm(visitForm, 'location', uuid(4), catalogs)
  assert.equal(studioForm.visitAddress, ''); assert.equal(studioForm.visitNotes, '')
  assert.equal(Object.hasOwn(c.scheduleCreationPayload(studioForm, catalogs), 'visitAddress'), false)
  for (const timezone of ['UTC', 'America/Los_Angeles', 'Asia/Jakarta']) {
    process.env.TZ = timezone
    for (const duration of [30, 60, 90, 120]) {
      const f = { ...form, startTime: '23:30', durationMinutes: String(duration) }
      assert.equal(c.scheduleCreationIntervals(f).length, duration / 30)
      assert.equal(c.scheduleCreationTimes(f).startsAt, '2026-12-15T23:30:00+08:00')
      assert.equal(c.scheduleCreationTimes(f).endDate, '2026-12-16')
    }
  }
  assert.equal(c.scheduleCreationTimes({ ...form, date: '2026-02-30' }), null)
  assert.equal(c.scheduleCreationTimes({ ...form, startTime: '08:15' }), null)
  assert.equal(c.scheduleCreationTimes({ ...form, durationMinutes: '45' }), null)
  assert.equal(c.scheduleCreationPayload(form, catalogs).capacity, 1)
  assert.equal(c.scheduleCreationPayload(form, catalogs).enrollmentType, 'REGULER')
  assert.equal(c.validateScheduleCreation({ ...visitForm, visitAddress: 'pendek' }, catalogs).visitAddress.length > 0, true)
  console.log('PASS primary instrument, eligible statuses, profile UUID/assignment filters, conditional Visit, all durations and WITA midnight across three device timezones')
  const rawStudent = () => ({ id: uuid(1), name: 'Siswa Fixture', status: 'AKTIF', whatsapp: '6281200000001', guardianId: null, guardian: null, instruments: [{ isPrimary: true, instrument: { id: uuid(2), name: 'Piano', isActive: true } }] })
  const slot = () => ({ id: uuid(5), startsAt: '2026-12-15T08:00:00+08:00', endsAt: '2026-12-15T09:00:00+08:00', updatedAt: '2026-12-08T00:00:00Z', teacherId: uuid(3), teacher: { id: uuid(3), user: { name: 'Pengajar Fixture' } }, instrumentId: uuid(2), instrument: { id: uuid(2), name: 'Piano' }, locationType: 'STUDIO', studioId: uuid(4), studio: { id: uuid(4), name: 'Studio Fixture' }, capacity: 1, status: 'DIBUKA', _count: { enrollments: 0 } })
  const enrollment = { id: uuid(6), scheduleId: uuid(5), studentId: uuid(1), confirmationStatus: 'MENUNGGU', student: { id: uuid(1), name: 'Siswa Fixture' } }
  let failure = null, changedPrimary = false, malformed = false
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push({ method: config.method, url: config.url, payload: config.data ? JSON.parse(config.data) : null })
    let data
    if (config.url === `/students/${uuid(1)}`) {
      data = rawStudent(); if (changedPrimary) data.instruments[0].instrument.id = uuid(99)
    } else if (config.method === 'post') {
      assert.equal(config.url, '/schedules/with-enrollment')
      if (failure) throw Object.assign(new Error('Fixture request'), failure === 'network' ? { request: {}, code: 'ECONNABORTED', config } : { config, response: { status: failure, data: { message: failure === 409 ? 'Siswa sudah memiliki jadwal pada waktu tersebut' : 'Data tidak valid' } } })
      data = malformed ? {} : { schedule: slot(), enrollment, derivedInstrumentId: uuid(2) }
    } else if (config.url === '/schedules') data = [slot()]
    else if (config.url === `/schedules/${uuid(5)}`) data = { ...slot(), enrollments: [enrollment] }
    else throw new Error('Unexpected request')
    return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } }
  }
  assert.ok((await c.createSingleSchedule({ ...form, studentId: '' }, catalogs)).errors.studentId)
  assert.equal(calls.length, 0)
  changedPrimary = true
  assert.ok((await c.createSingleSchedule(form, catalogs)).errors.studentId)
  assert.equal(calls.filter((r) => r.method === 'post').length, 0)
  changedPrimary = false
  const result = await c.createSingleSchedule(form, catalogs)
  assert.equal(result.created.scheduleId, uuid(5)); assert.equal(result.created.enrollmentId, uuid(6))
  assert.equal(calls.filter((r) => r.method === 'post').length, 1)
  assert.deepEqual(calls.at(-1).payload, c.scheduleCreationPayload(form, catalogs))
  for (const status of [400, 401, 403, 409, 429, 500, 'network']) {
    failure = status; const before = calls.length
    const error = await c.createSingleSchedule(form, catalogs)
    assert.ok(error.error); assert.equal(Boolean(error.uncertain), status === 500 || status === 'network')
    assert.equal(calls.slice(before).filter((r) => r.method === 'post').length, 1, 'No automatic POST retry')
    if (status === 409) assert.ok(error.errors.studentId)
  }
  failure = null; malformed = true
  assert.equal((await c.createSingleSchedule(form, catalogs)).uncertain, true)
  const before = calls.length
  const found = await c.inspectUncertainSchedule(c.scheduleCreationPayload(form, catalogs))
  assert.equal(found.found.scheduleId, uuid(5)); assert.equal(found.found.enrollmentId, uuid(6))
  assert.ok(calls.slice(before).every((r) => r.method === 'get'))
  const missing = await c.inspectUncertainSchedule({ ...c.scheduleCreationPayload(form, catalogs), startsAt: '2026-12-15T10:00:00+08:00' })
  assert.equal(missing.found, null); assert.match(missing.message, /belum membuktikan/)
  console.log('PASS single atomic POST, fresh-student preflight, no request on invalid form, backend errors, uncertain timeout/5xx/malformed response and GET-only reconciliation without retries')
} finally { await vite.close() }
