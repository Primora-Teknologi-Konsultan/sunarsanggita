import assert from 'node:assert/strict'
import { browserPage } from './cdp.mjs'

const cases = [
  { code: 'PGJ42', pin: '430981', name: 'Pengajar Dua Digit' },
  { code: 'PGJ00', pin: '000123', name: 'Pengajar Dua Nol' },
  { code: 'PGJ0042', pin: '042137', name: 'Pengajar Empat Digit' },
  { code: 'PGJ-ABCDEF12', pin: '108294', name: 'Pengajar Kode Lama' },
]
const p = await browserPage()
const read = expression => p.evaluate(expression)
const wait = expression => p.until(`Boolean(${expression})`)
const element = selector => `document.querySelector(${JSON.stringify(selector)})`
const click = selector => read(`void ${element(selector)}.click()`)
const text = selector => read(`${element(selector)}.textContent.trim()`)
const fill = (selector, value) => read(`(() => {
  const input = ${element(selector)}
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)})
  input.dispatchEvent(new Event('input', { bubbles: true }))
})()`)
const openRoute = path => read(`history.pushState({}, '', ${JSON.stringify(path)}); dispatchEvent(new PopStateEvent('popstate'))`)

try {
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await p.send('Page.navigate', { url: 'http://localhost:5173/login' })
  await wait(element('#username'))
  await read(`(async () => {
    const { api } = await import('/src/services/api.js')
    const cases = ${JSON.stringify(cases)}
    const id = n => 'c2000000-0000-4000-8000-' + String(n).padStart(12, '0')
    const instrument = { id: id(10), name: 'Piano Fixture', isActive: true }
    const studio = { id: id(11), name: 'Studio Fixture', isActive: true, maxCapacity: 5, address: 'Alamat studio fixture', branchId: id(12) }
    const teachers = []
    const admin = { id: id(99), name: 'Admin Fixture', role: 'ADMIN', isActive: true }
    const activity = window.teacherCodeFixture = { creates: 0, teacherLogins: 0, copies: [] }
    let profile = admin
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: { writeText: async value => { activity.copies.push(value) } },
    })
    api.defaults.baseURL = 'https://sunar-fixture.invalid/api'
    api.defaults.adapter = async config => {
      const { url, method } = config
      const ok = (data, status = 200) => ({ config, status, headers: {}, data: { success: true, data } })
      if (method === 'post' && url === '/auth/login') {
        const body = JSON.parse(config.data)
        if (Object.hasOwn(body, 'teacherCode')) {
          activity.teacherLogins++
          const match = cases.find(row => row.code === body.teacherCode && row.pin === body.pin)
          const teacher = teachers.find(row => row.teacherCode === match?.code)
          if (Object.keys(body).length !== 2 || !teacher) throw { config, response: { status: 401 } }
          profile = { ...teacher.user, role: 'PENGAJAR', teacher: { id: teacher.id, teacherCode: teacher.teacherCode } }
        } else profile = admin
        const accessToken = 'fixture.' + btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })) + '.fixture'
        return ok({ accessToken, tokenType: 'Bearer', user: {
          ...profile, teacherId: profile.teacher?.id, teacherCode: profile.teacher?.teacherCode,
        } })
      }
      if (method === 'get' && url === '/auth/me') return ok(profile)
      if (method === 'get' && url === '/schedules') return ok([])
      if (profile.role !== 'ADMIN') throw Error('Akses master di luar sesi admin')
      if (method === 'get' && url === '/instruments') return ok([instrument])
      if (method === 'get' && url === '/studios') return ok([studio])
      if (method === 'post' && url === '/teachers') {
        const body = JSON.parse(config.data)
        const index = cases.findIndex(({ name }) => name === body.name)
        if (index < 0 || teachers.some(row => row.user.name === body.name) ||
            Object.keys(body).sort().join(',') !== 'instrumentIds,name,studioIds,whatsapp' ||
            body.instrumentIds?.length !== 1 || body.instrumentIds[0] !== instrument.id ||
            body.studioIds?.length !== 1 || body.studioIds[0] !== studio.id) throw Error('Payload tambah tidak sesuai')
        const { name, code, pin } = cases[index]
        const teacher = {
          id: id(20 + index), teacherCode: code, whatsapp: body.whatsapp, isActive: true,
          user: { id: id(30 + index), name, isActive: true }, instruments: [{ instrument }], studios: [{ studio }],
        }
        teachers.push(teacher)
        activity.creates++
        return ok({ ...teacher, initialPin: pin }, 201)
      }
      if (method === 'get' && url === '/teachers') return ok([...teachers])
      if (method === 'get' && url.startsWith('/teachers/')) return ok(teachers.find(row => url === '/teachers/' + row.id))
      if (method === 'get' && url === '/notifications') return ok([])
      if (method === 'get' && url === '/capacity/studios') return ok({ ...config.params, endTime: '09:00', studios: [] })
      throw Error('Endpoint tak terduga dalam fixture')
    }
  })()`)

  await fill('#username', 'fixture')
  await fill('#password', 'fixture')
  await click('button[type=submit]')
  await wait('location.pathname === "/admin/dashboard"')
  await openRoute('/admin/data-pengajar')
  await wait(element('.teacher-add'))

  for (const { code, pin, name } of cases) {
    await click('.teacher-add')
    const submit = '.add-student-dialog button[type=submit]'
    await wait(element(submit + ':enabled'))
    await fill('#new-student-name', name)
    await fill('#new-student-phone', '081200000034')
    for (const field of ['instruments', 'studios']) {
      await click('#multi-select-' + field)
      await wait(element('#multi-select-' + field + '-options input'))
      await click('#multi-select-' + field + '-options input')
      await click('#multi-select-' + field)
    }
    await click(submit)
    await wait(element('.teacher-credentials-dialog'))
    assert.equal(await text('[data-credential="code"]'), code)
    assert.ok(await text('[data-credential="pin"]') === pin, 'Dialog harus mempertahankan enam digit PIN')
    await click('.teacher-credentials-dialog .credential-copy-actions button:first-child')
    await wait(`${element('.teacher-credentials-dialog [role="status"]')}?.textContent.includes('Kode Pengajar berhasil disalin.')`)
    assert.equal(await read('window.teacherCodeFixture.copies.at(-1)'), code)
    await click('.teacher-credentials-dialog .credential-copy-actions button:last-child')
    await wait(`${element('.teacher-credentials-dialog [role="status"]')}?.textContent.includes('PIN awal berhasil disalin.')`)
    assert.ok(await read('window.teacherCodeFixture.copies.at(-1)') === pin, 'Salin PIN harus mempertahankan string PIN')
    await click('.teacher-credentials-dialog footer button')
    await wait(`!${element('.teacher-credentials-dialog')} && document.activeElement.matches('.teacher-add')`)
    await wait(`${element('.teacher-table')}?.textContent.includes(${JSON.stringify(name)})`)
    assert.equal(await read(`${element('.teacher-table .teacher-account-id')}.innerText.trim()`), code)
    assert.ok(!(await text('.teacher-table')).includes(pin), 'PIN tidak boleh masuk daftar Pengajar')
    await click('.teacher-table button[aria-label^="Detail Pengajar:"]')
    await wait(element('.detail-teacher-dialog .record-detail-identifier'))
    assert.equal(await text('.detail-teacher-dialog .record-detail-identifier'), code)
    assert.ok(!(await text('.detail-teacher-dialog')).includes(pin), 'PIN tidak boleh muncul kembali dalam detail')
    await click('.teacher-detail-footer button:last-child')
    await wait(`!${element('.detail-teacher-dialog')}`)
  }
  assert.equal(await read('window.teacherCodeFixture.creates'), cases.length)

  await click('.admin-logout')
  for (const [index, { code, pin, name }] of cases.entries()) {
    await wait(`location.pathname === '/login' && ${element('input[value="pengajar"]')}`)
    await click('input[value="pengajar"]')
    await wait(element('#teacherCode'))
    await fill('#teacherCode', ' ' + code.toLowerCase() + ' ')
    await fill('#pin', pin.slice(0, -1))
    await click('button[type=submit]')
    await wait(`${element('#pin')}.getAttribute('aria-invalid') === 'true'`)
    assert.equal(await read('window.teacherCodeFixture.teacherLogins'), index)
    await fill('#pin', pin)
    await click('button[type=submit]')
    await wait(`location.pathname === '/pengajar/dashboard' && document.querySelector('main')?.textContent.includes(${JSON.stringify(name)})`)
    assert.equal(await read('window.teacherCodeFixture.teacherLogins'), index + 1)
    await click('.teacher-logout')
  }
  await wait(`location.pathname === '/login' && ${element('#username')}`)
  console.log('PASS four teacher code formats in Add, credentials/copy, list, detail and teacher login; six-digit PINs retained; mock API only')
} finally {
  p.close()
}
