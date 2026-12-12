import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api } = await vite.ssrLoadModule('/src/services/api.js')
  const service = await vite.ssrLoadModule('/src/services/scheduleConfirmations.js')
  const { createScheduleReader } = await vite.ssrLoadModule('/src/services/scheduleReader.js')
  const { paginateItems } = await vite.ssrLoadModule('/src/utils/pagination.js')
  const { default: Table } = await vite.ssrLoadModule('/src/components/admin/confirmations/ConfirmationTable.jsx')
  const id = n => 'b7000000-0000-4000-8000-' + String(n).padStart(12, '0')
  const teacher = { id: id(900), user: { id: id(901), name: 'Pengajar Fixture', isActive: true }, teacherCode: 'PGJ-FIXTURE', whatsapp: '6281200000001', isActive: true, instruments: [], studios: [] }
  const make = (n, type, status = ['TERJADWAL', 'DIPROSES', 'TERKIRIM', 'GAGAL'][n % 4]) => ({
    id: id((type === 'KONFIRMASI' ? 100 : 200) + n), type, status, recipient: ['WALI', 'SISWA', 'PENGAJAR'][n % 3], channel: ['IN_APP', 'WHATSAPP', 'EMAIL'][n % 3],
    scheduleId: id(700), scheduledAt: '2026-12-12T08:00:00+08:00', createdAt: '2026-12-11T10:00:00+08:00', sentAt: status === 'TERKIRIM' ? '2026-12-12T08:01:00+08:00' : null,
    schedule: { id: id(700), teacherId: teacher.id, teacher: { id: teacher.id, teacherCode: teacher.teacherCode }, startsAt: '2026-12-11T16:00:00Z', endsAt: '2026-12-11T17:00:00Z', status: n === 0 ? 'DIBATALKAN' : 'DIBUKA', locationType: n === 1 ? 'VISIT' : 'STUDIO', visitAddress: 'Alamat Visit Fixture', instrument: { name: 'Piano' }, studio: { name: 'Studio Fixture' } },
    enrollment: { confirmationStatus: n === 1 ? 'DIBATALKAN' : 'MENUNGGU', student: { name: 'Siswa Fixture ' + n, guardian: { name: 'Wali Fixture' } } },
    message: 'NOT_RETAINED', targetPhone: 'NOT_RETAINED', errorMessage: 'NOT_RETAINED',
  })
  let mode = 'normal', calls = [], active = 0, peak = 0
  api.defaults.adapter = async config => {
    assert.equal(config.method, 'get')
    calls.push({ url: config.url, params: config.params })
    active++; peak = Math.max(peak, active)
    try {
      await new Promise(resolve => setTimeout(resolve, 3))
      if (config.url === '/teachers') {
        if (mode === 'names-error') throw { response: { status: 500 }, config }
        return { config, status: 200, headers: {}, data: { success: true, data: [teacher] } }
      }
      assert.equal(config.url, '/notifications')
      if (mode === 'partial' && config.params.type === 'PERUBAHAN_JADWAL') throw { response: { status: 500 }, config }
      if (['401', '403', '400', '429', '500'].includes(mode)) throw { response: { status: Number(mode) }, config }
      if (mode === 'network') throw { request: {}, code: 'ERR_NETWORK', config }
      const { type, status, search, recipient } = config.params
      let rows = mode === 'empty' || search === 'kosong' ? [] : Array.from({ length: mode === 'large' ? 100 : 4 }, (_, n) => make(n, type))
      let summary = mode === 'large' ? { TERJADWAL: 120, DIPROSES: 2, TERKIRIM: 3, GAGAL: 4 } : Object.fromEntries(['TERJADWAL', 'DIPROSES', 'TERKIRIM', 'GAGAL'].map(key => [key, rows.filter(row => row.status === key).length]))
      if (search && search !== 'kosong') rows = rows.filter(row => row.enrollment.student.name.toLowerCase().includes(search.toLowerCase()))
      if (recipient) rows = rows.filter(row => row.recipient === recipient)
      if (search || recipient) summary = Object.fromEntries(Object.keys(summary).map(key => [key, rows.filter(row => row.status === key).length]))
      if (status) rows = rows.filter(row => row.status === status)
      if (mode === 'bad-channel' && rows.length) rows[0].channel = 'UNKNOWN'
      return { config, status: 200, headers: {}, data: { success: true, data: rows, meta: { summary } } }
    } finally { active-- }
  }
  assert.deepEqual(service.confirmationQuery({ first: '2026-12-12', last: '2026-12-12', status: 'GAGAL', recipient: 'WALI', search: '  Siswa  ' }).params, { status: 'GAGAL', recipient: 'WALI', search: 'Siswa', from: '2026-12-12T00:00:00+08:00', to: '2026-12-12T23:59:59.999+08:00' })
  for (const filters of [{ recipient: 'SISWA' }, { type: 'PENGINGAT' }, { first: '2026-12-12' }, { first: '2026-12-13', last: '2026-12-12' }, { search: 'x'.repeat(101) }]) assert.throws(() => service.confirmationQuery(filters))
  console.log('PASS exact backend filters, WITA day boundaries, search limit and unsupported Student/type filter rejected')

  const reader = createScheduleReader()
  const resource = reader.resource
  reader.resource = (key, loader, options) => resource(key, async request => {
    const data = await loader(request)
    assert.ok(!JSON.stringify(data).includes('NOT_RETAINED'), 'Cached values exclude raw message/phone/provider fields')
    return data
  }, options)
  const [first, second] = await Promise.all([service.getConfirmationNotifications({}, { reader }), service.getConfirmationNotifications({}, { reader })])
  assert.equal(first.rows.length, 8); assert.deepEqual(first, second); assert.equal(calls.filter(c => c.url === '/notifications').length, 2); assert.equal(calls.filter(c => c.url === '/teachers').length, 1); assert.ok(peak <= 3)
  assert.equal(first.matching, 8); assert.equal(first.rows.filter(row => row.schedule.status === 'Dibatalkan').length, 2)
  assert.ok(first.rows.some(row => row.answer === 'Pendaftaran dibatalkan'))
  assert.ok(first.rows.some(row => row.recipientName === 'Pengajar Fixture'))
  assert.ok(!JSON.stringify(first).includes('NOT_RETAINED'))
  assert.ok(!JSON.stringify(first).includes('6281200000001'))
  const html = renderToStaticMarkup(createElement(Table, { pagination: paginateItems(first.rows, 1, 10), matching: first.matching, onPageChange() {} }))
  for (const phrase of ['Status sesi: ', 'Dibatalkan', 'Kanal: ', 'Internal', 'WhatsApp', 'Email', 'Konfirmasi siswa:', 'Menunggu jawaban', 'Dikirim', 'Dijadwalkan', 'WITA', 'Wali Fixture']) assert.ok(html.includes(phrase), phrase)
  const missingTime = { ...first.rows.find(row => row.status === 'TERKIRIM'), sentAt: null }
  const missingTimeHtml = renderToStaticMarkup(createElement(Table, { pagination: paginateItems([missingTime], 1, 10), matching: 1, onPageChange() {} }))
  assert.ok(missingTimeHtml.includes('Waktu kirim belum tersedia'))
  assert.ok(!missingTimeHtml.includes('Belum terkirim'))
  console.log('PASS two type requests plus one catalog, caching/dedup/concurrency, all channels/statuses, separate student answers and canceled-session messages preserved')

  const selected = await service.getConfirmationNotifications({ status: 'GAGAL' }, { reader })
  assert.equal(selected.rows.length, 2); assert.equal(selected.matching, 2); assert.equal(selected.summary.TERJADWAL, 2)
  mode = 'large'
  const large = await service.getConfirmationNotifications({}, { reader, fresh: true })
  assert.equal(large.rows.length, 200); assert.equal(large.matching, 258); assert.equal(large.summary.TERJADWAL, 240); assert.equal(large.truncated, true)
  assert.equal(paginateItems(large.rows, 20, 10).rows.length, 10)
  assert.equal(paginateItems(large.rows, 99, 10).currentPage, 20)
  console.log('PASS summary ignores status filter as backend contract, >100 records use summary, client pagination covers loaded rows only')
  mode = 'empty'
  assert.equal((await service.getConfirmationNotifications({}, { reader, fresh: true })).matching, 0)
  mode = 'names-error'
  const fallback = await service.getConfirmationNotifications({}, { reader, fresh: true })
  assert.equal(fallback.namesIncomplete, true); assert.equal(fallback.matching, 8)
  assert.ok(fallback.rows.some(row => row.recipientName === 'Pengajar PGJ-FIXTURE'))
  for (const failure of ['partial', 'bad-channel', '400', '401', '403', '429', '500', 'network']) {
    mode = failure
    await assert.rejects(service.getConfirmationNotifications({}, { reader, fresh: true }))
  }
  assert.match(service.confirmationApiError({ response: { status: 403 } }).error, /izin/)
  assert.match(service.confirmationApiError({ request: {}, code: 'ERR_NETWORK' }).error, /koneksi/)
  mode = 'normal'
  const canceledReader = createScheduleReader(), controller = new AbortController()
  controller.abort()
  await assert.rejects(service.getConfirmationNotifications({}, { reader: canceledReader, signal: controller.signal }))
  reader.clear(); canceledReader.clear()
  console.log('PASS empty, catalog failure, partial list failure without partial totals, HTTP/network/malformed response, GET-only retries and cancellation')
} finally { await vite.close() }
