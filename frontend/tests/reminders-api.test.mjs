import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api } = await vite.ssrLoadModule('/src/services/api.js')
  const { reminderFilters, getReminderNotifications } = await vite.ssrLoadModule('/src/services/reminders.js')
  const { notificationHistoryQuery, confirmationQuery } = await vite.ssrLoadModule('/src/services/scheduleConfirmations.js')
  const { createScheduleReader } = await vite.ssrLoadModule('/src/services/scheduleReader.js')
  const { paginateItems } = await vite.ssrLoadModule('/src/utils/pagination.js')
  const { default: Table } = await vite.ssrLoadModule('/src/components/admin/confirmations/ConfirmationTable.jsx')
  assert.equal(reminderFilters({ period: 'tomorrow' }, '2026-12-31').first, '2027-01-01')
  assert.deepEqual(notificationHistoryQuery(reminderFilters({ period: 'week' }, '2026-12-31'), { PENGINGAT: 'Pengingat' }).params, {
    from: '2026-12-31T00:00:00+08:00', to: '2027-01-06T23:59:59.999+08:00',
  })
  const { notificationPeriodDates } = await vite.ssrLoadModule('/src/services/reminders.js')
  assert.deepEqual(confirmationQuery(notificationPeriodDates({ period: 'lastWeek' }, '2027-01-03')).params, {
    from: '2026-12-28T00:00:00+08:00', to: '2027-01-03T23:59:59.999+08:00',
  })
  assert.deepEqual(confirmationQuery(notificationPeriodDates({ period: 'lastWeek' }, '2028-03-01')).params, {
    from: '2028-02-24T00:00:00+08:00', to: '2028-03-01T23:59:59.999+08:00',
  })
  assert.deepEqual(notificationHistoryQuery(reminderFilters({ period: '', status: 'GAGAL' }, '2027-01-03'), { PENGINGAT: 'Pengingat' }).params, { status: 'GAGAL' })
  assert.equal(reminderFilters({ period: 'month' }, '2028-02-20').last, '2028-02-29')
  assert.equal(reminderFilters({ period: 'month' }, '2027-02-20').last, '2027-02-28')
  const dates = notificationHistoryQuery(reminderFilters({ period: 'today', status: 'DIPROSES', recipient: 'WALI', search: 'Nama' }, '2026-12-12'), { PENGINGAT: 'Pengingat' })
  assert.equal(dates.params.from, '2026-12-12T00:00:00+08:00')
  assert.equal(dates.params.to, '2026-12-12T23:59:59.999+08:00')
  assert.deepEqual(Object.keys(dates.params).sort(), ['status', 'recipient', 'search', 'from', 'to'].sort())
  assert.throws(() => reminderFilters({ period: 'invalid' }))
  assert.throws(() => reminderFilters({ period: 'custom', first: '2026-12-12' }))
  assert.throws(() => notificationHistoryQuery(reminderFilters({ period: 'custom', first: '2026-12-13', last: '2026-12-12' }), { PENGINGAT: 'Pengingat' }))
  assert.throws(() => confirmationQuery({ type: 'PENGINGAT' }), 'Confirmation scope is preserved')
  assert.throws(() => notificationHistoryQuery({ type: 'PENGINGAT', recipient: 'SISWA' }, { PENGINGAT: 'Pengingat' }))
  console.log('PASS WITA period boundaries, year/leap transitions, exact backend filters and original confirmation scope')

  const id = n => 'b9000000-0000-4000-8000-' + String(n).padStart(12, '0')
  const teacher = { id: id(900), teacherCode: 'PGJ-FIXTURE', whatsapp: '6281200000001', isActive: true, user: { id: id(901), name: 'Pengajar Fixture', isActive: true }, instruments: [], studios: [] }
  let mode = 'normal', calls = [], active = 0, peak = 0
  const make = (n, status) => ({
    id: id(n + 1), scheduleId: id(700), type: 'PENGINGAT', recipient: ['WALI', 'SISWA', 'PENGAJAR'][n % 3], channel: ['IN_APP', 'WHATSAPP', 'EMAIL'][n % 3],
    status, scheduledAt: '2026-12-12T08:13:17+08:00', reminderOffsetHours: [2, 4, 6, 12, 24][n % 5], createdAt: '2026-12-10T09:00:00+08:00', sentAt: status === 'TERKIRIM' ? '2026-12-12T08:14:00+08:00' : null,
    schedule: { id: id(700), teacherId: teacher.id, teacher: { id: teacher.id, teacherCode: teacher.teacherCode }, startsAt: '2026-12-20T10:00:00+08:00', endsAt: '2026-12-20T11:00:00+08:00', status: n === 0 ? 'DIBATALKAN' : 'DIBUKA', locationType: n === 1 ? 'VISIT' : 'STUDIO', visitAddress: 'Alamat Visit Fixture', instrument: { name: 'Piano' }, studio: { name: 'Studio Fixture' } },
    enrollment: { confirmationStatus: 'MENUNGGU', student: { name: 'Siswa Fixture ' + n, guardian: { name: 'Wali Fixture' } } },
    message: 'NOT_RETAINED', targetPhone: 'NOT_RETAINED', errorMessage: 'NOT_RETAINED',
  })
  api.defaults.adapter = async config => {
    assert.equal(config.method, 'get'); calls.push({ url: config.url, params: config.params })
    active++; peak = Math.max(peak, active)
    try {
      await new Promise(resolve => setTimeout(resolve, 2))
      if (config.url === '/teachers') {
        if (mode === 'names-error') throw { config, response: { status: 500 } }
        return { config, status: 200, headers: {}, data: { success: true, data: [teacher] } }
      }
      assert.equal(config.url, '/notifications')
      assert.equal(config.params.type, 'PENGINGAT')
      assert.ok(Object.keys(config.params).every(key => ['type', 'status', 'recipient', 'search', 'from', 'to'].includes(key)))
      if (['400', '401', '403', '429', '500'].includes(mode)) throw { config, response: { status: Number(mode) } }
      if (mode === 'network') throw { config, request: {}, code: 'ERR_NETWORK' }
      let rows = Array.from({ length: mode === 'large' ? 216 : 12 }, (_, n) => make(n, mode === 'large' ? n < 210 ? 'TERJADWAL' : n < 212 ? 'DIPROSES' : n < 215 ? 'TERKIRIM' : 'GAGAL' : ['TERJADWAL', 'DIPROSES', 'TERKIRIM', 'GAGAL'][n % 4]))
      if (mode === 'empty') rows = []
      if (config.params.recipient) rows = rows.filter(row => row.recipient === config.params.recipient)
      if (config.params.search) rows = rows.filter(row => row.enrollment.student.name.toLowerCase().includes(config.params.search.toLowerCase()))
      if (config.params.from) rows = rows.filter(row => Date.parse(row.scheduledAt) >= Date.parse(config.params.from))
      if (config.params.to) rows = rows.filter(row => Date.parse(row.scheduledAt) <= Date.parse(config.params.to))
      const summary = Object.fromEntries(['TERJADWAL', 'DIPROSES', 'TERKIRIM', 'GAGAL'].map(status => [status, rows.filter(row => row.status === status).length]))
      if (config.params.status) rows = rows.filter(row => row.status === config.params.status)
      if (mode === 'bad-channel') rows[0].channel = 'UNKNOWN'
      return { config, status: 200, headers: {}, data: { success: true, data: rows.slice(0, 100), meta: { summary } } }
    } finally { active-- }
  }
  const reader = createScheduleReader(), resource = reader.resource
  reader.resource = (key, loader, options) => resource(key, async request => {
    const data = await loader(request); assert.ok(!JSON.stringify(data).includes('NOT_RETAINED')); return data
  }, options)
  const [first, again] = await Promise.all([getReminderNotifications({}, { reader }), getReminderNotifications({}, { reader })])
  assert.deepEqual(first, again)
  assert.equal(first.rows.length, 12); assert.equal(first.matching, 12); assert.equal(first.summary.DIPROSES, 3)
  assert.equal(calls.filter(c => c.url === '/notifications').length, 1)
  assert.equal(calls.filter(c => c.url === '/teachers').length, 1); assert.ok(peak <= 3)
  assert.ok(first.rows.some(row => row.schedule.status === 'Dibatalkan'), 'Old reminders are not silently hidden')
  assert.equal(first.rows[0].scheduledAt, '2026-12-12T08:13:17+08:00')
  assert.equal(first.rows[0].schedule.date, '2026-12-20')
  const html = renderToStaticMarkup(createElement(Table, { reminder: true, pagination: paginateItems(first.rows, 1, 10), matching: first.matching, onPageChange() {} }))
  assert.equal((html.match(/scope="col"/g) || []).length, 5)
  for (const phrase of ['Daftar Pengingat', 'Waktu pengingat', '2026-12-12T08:13:17+08:00', 'Kanal: Internal', 'Kanal: WhatsApp', 'Wali Fixture', 'Pengajar Fixture', 'Status sesi: Dibatalkan']) assert.ok(html.includes(phrase), phrase)
  assert.ok(!html.includes('H-1')); assert.ok(!html.includes('simulasi'))
  assert.ok(!JSON.stringify(first).includes('NOT_RETAINED'))
  const page = readFileSync(new URL('../src/pages/admin/Reminders.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(page, /useAdminData|utils\/reminders|reminderIssues|reminderTime\(/)
  const today = await getReminderNotifications({ period: 'today', today: '2026-12-12' }, { reader })
  const lessonDay = await getReminderNotifications({ period: 'today', today: '2026-12-20' }, { reader })
  assert.equal(today.matching, 12); assert.equal(lessonDay.matching, 0)
  console.log('PASS direct scheduledAt/sentAt without H-1, one notification GET, teacher names, DTO privacy, all statuses/channels and reminder-time filtering')

  mode = 'large'
  const large = await getReminderNotifications({}, { reader, fresh: true })
  assert.equal(large.rows.length, 100); assert.equal(large.matching, 216); assert.equal(large.summary.TERJADWAL, 210); assert.equal(large.truncated, true)
  assert.equal(paginateItems(large.rows, 99, 10).currentPage, 10)
  const selected = await getReminderNotifications({ status: 'TERKIRIM' }, { reader })
  assert.equal(selected.rows.length, 3); assert.equal(selected.summary.TERJADWAL, 210)
  assert.equal(selected.matching, 3)
  const searched = await getReminderNotifications({ search: 'Siswa Fixture 215' }, { reader })
  assert.equal(searched.rows.length, 1); assert.equal(searched.rows[0].student, 'Siswa Fixture 215')
  mode = 'names-error'
  assert.equal((await getReminderNotifications({}, { reader, fresh: true })).namesIncomplete, true)
  mode = 'empty'
  assert.equal((await getReminderNotifications({}, { reader, fresh: true })).matching, 0)
  for (const failure of ['400', '401', '403', '429', '500', 'network', 'bad-channel']) {
    mode = failure; await assert.rejects(getReminderNotifications({}, { reader, fresh: true }))
  }
  mode = 'normal'
  const canceled = new AbortController(); canceled.abort()
  await assert.rejects(getReminderNotifications({}, { reader, signal: canceled.signal, fresh: true }))
  reader.clear()
  console.log('PASS complete summary over 100 rows, loaded-row pagination, server search, status-independent counts, catalog/HTTP/network errors and cancellation; GET only')
} finally { await vite.close() }
