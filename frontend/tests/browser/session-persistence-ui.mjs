import assert from 'node:assert/strict'
import http from 'node:http'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { browserPage } from './cdp.mjs'

const dist = process.env.SUNAR_TEST_DIST || 'dist'
const realOrigin = process.env.SUNAR_TEST_REAL_API
if (realOrigin && !/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(realOrigin)) throw new Error('Use an isolated loopback backend')
const credentials = realOrigin ? JSON.parse(process.env.SUNAR_TEST_DEMO_CREDENTIALS) : {
  username: 'fixture', password: 'fixture-pass', teacherCode: 'PGJ-FIXTURE', pin: '000001',
}
const id = '99000000-0000-4000-8000-000000000001'
const teacherId = '99000000-0000-4000-8000-000000000002'
const makeToken = (role, offset = 3600) => 'fixture.' + Buffer.from(JSON.stringify({
  exp: Math.floor(Date.now() / 1000) + offset, role,
})).toString('base64url') + '.fixture'
let mode = 'ok', meReads = 0, release
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  if (!url.pathname.startsWith('/api/')) {
    const file = /^\/assets\/[\w.-]+$/.test(url.pathname) ? url.pathname.slice(1) : 'index.html'
    try {
      const body = await readFile(join(dist, file))
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
      return res.end(body)
    } catch { res.writeHead(404); return res.end() }
  }

  // Exercise reads and authentication only, even when an actual backend is attached.
  if (req.method !== 'GET' && !(req.method === 'POST' && url.pathname === '/api/auth/login')) {
    res.writeHead(405); return res.end()
  }
  let body = ''
  if (req.method === 'POST') for await (const chunk of req) body += chunk
  const json = (status, data, meta) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ success: status === 200, data, meta }))
  }
  if (url.pathname === '/api/auth/me') {
    meReads++
    if (mode === 'hold') await new Promise(resolve => { release = resolve })
    if (mode === 'offline') return res.destroy()
    if (mode === 'invalid') return json(401)
  }
  if (realOrigin) {
    try {
      const response = await fetch(realOrigin + url.pathname + url.search, {
        method: req.method, headers: { 'Content-Type': 'application/json', Authorization: req.headers.authorization || '' },
        body: body || undefined, redirect: 'manual',
      })
      res.writeHead(response.status, { 'Content-Type': response.headers.get('content-type') || 'application/json' })
      return res.end(await response.text())
    } catch { return json(503) }
  }
  if (url.pathname === '/api/auth/login') {
    const role = JSON.parse(body).teacherCode ? 'PENGAJAR' : 'ADMIN'
    return json(200, { accessToken: makeToken(role), tokenType: 'Bearer',
      user: { id, role, teacherId: role === 'PENGAJAR' ? teacherId : undefined } })
  }
  if (url.pathname === '/api/auth/me') {
    const role = JSON.parse(Buffer.from(req.headers.authorization.split('.')[1], 'base64url')).role
    return json(200, { id, name: 'Fixture', role, isActive: mode !== 'inactive',
      teacher: role === 'PENGAJAR' ? { id: teacherId, teacherCode: credentials.teacherCode } : null })
  }
  if (url.pathname === '/api/notifications') return json(200, [], { summary: { TERJADWAL: 0, DIPROSES: 0, TERKIRIM: 0, GAGAL: 0 } })
  if (url.pathname === '/api/capacity/studios') return json(200, { ...Object.fromEntries(url.searchParams), endTime: '09:00', studios: [] })
  return json(200, [])
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
const page = await browserPage()
const ev = page.evaluate
const wait = expression => page.until('Boolean(' + expression + ')')
const waitPath = path => wait('location.pathname+location.search===' + JSON.stringify(path))
const navigate = path => page.send('Page.navigate', { url: origin + path })
const click = selector => ev('document.querySelector(' + JSON.stringify(selector) + ').click()')
const fill = (id, value) => ev('(()=>{const e=document.getElementById(' + JSON.stringify(id) + ');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,' + JSON.stringify(value) + ');e.dispatchEvent(new Event("input",{bubbles:true}))})()')
const token = () => ev('sessionStorage.getItem("sunar-access-token")')
const writeToken = value => ev('sessionStorage.setItem("sunar-access-token",' + JSON.stringify(value) + ')')
async function login(role) {
  await wait('document.querySelector("#username")')
  if (role === 'ADMIN') { await fill('username', credentials.username); await fill('password', credentials.password) }
  else { await click('input[value=pengajar]'); await fill('teacherCode', credentials.teacherCode); await fill('pin', credentials.pin) }
  await click('button[type=submit]')
  await waitPath(role === 'ADMIN' ? '/admin/dashboard' : '/pengajar/dashboard')
  assert.deepEqual(await ev('Object.keys(sessionStorage)'), ['sunar-access-token'])
}
const adminPage = '/admin/jadwal-les?date=2044-06-08'
try {
  await navigate('/login')
  await login('ADMIN')
  await ev('history.pushState({},"",' + JSON.stringify(adminPage) + ');dispatchEvent(new PopStateEvent("popstate"))')
  await wait('document.querySelector(".lesson-management")')
  const adminToken = await token()
  mode = 'hold'
  const before = meReads
  await page.send('Page.reload', { ignoreCache: true })
  await wait('document.body.textContent.includes("Memeriksa sesi")')
  await waitPath(adminPage)
  assert.equal(await ev('!!document.querySelector("#username")'), false)
  for (let i = 0; i < 20 && !release; i++) await new Promise(resolve => setTimeout(resolve, 50))
  assert.equal(typeof release, 'function')
  mode = 'ok'
  release()
  await wait('document.querySelector(".lesson-management")')
  assert.equal(meReads, before + 1)
  assert.equal(await token(), adminToken)
  await click('.admin-logout')
  await waitPath('/login')
  assert.equal(await token(), null)
  await navigate(adminPage)
  await waitPath('/login')
  assert.equal(await token(), null)

  await login('PENGAJAR')
  await page.send('Page.reload', { ignoreCache: true })
  await wait('document.querySelector(".teacher-page")')
  await waitPath('/pengajar/dashboard')
  await navigate(adminPage)
  await waitPath('/pengajar/dashboard')
  assert.equal(await ev('!!document.querySelector(".lesson-management")'), false)
  await wait('document.querySelector(".teacher-logout")')
  await click('.teacher-logout')
  await waitPath('/login')

  if (!realOrigin) {
    mode = 'offline'
    await writeToken(adminToken)
    await navigate(adminPage)
    await wait('document.body.textContent.includes("Sesi belum dapat diperiksa")')
    await waitPath(adminPage)
    assert.equal(await token(), adminToken)
    mode = 'ok'
    await click('.page-loader button')
    await wait('document.querySelector(".lesson-management")')
    await waitPath(adminPage)

    for (const [value, invalidMode] of [[makeToken('ADMIN', -60), 'ok'], ['corrupt', 'ok'], [adminToken, 'inactive'], [adminToken, 'invalid']]) {
      mode = invalidMode
      await writeToken(value)
      await navigate(adminPage)
      await waitPath('/login')
      assert.equal(await token(), null)
    }
  }
  console.log('PASS ' + (realOrigin ? 'isolated PostgreSQL backend' : 'mock API, retry, expired/corrupt/inactive/401') +
    ': Admin and Teacher reload, same URL/query, loading guard, logout and role access')
} finally {
  page.close()
  server.close()
}
