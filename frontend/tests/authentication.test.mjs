// Semua response/token di file ini adalah fixture adapter, tanpa request jaringan.
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api, clearAccessToken, onSessionExpired } = await server.ssrLoadModule('/src/services/api.js')
  const auth = await server.ssrLoadModule('/src/services/auth.js')
  const { validateLogin, validateTeacherLogin } = await server.ssrLoadModule('/src/utils/validateLogin.js')
  const originalAdapter = api.defaults.adapter
  const originalBase = api.defaults.baseURL
  api.defaults.baseURL = 'http://localhost:3000/api'
  const token = (seconds = 3600) => 'test.' + Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds })).toString('base64url') + '.fixture'
  let requests = []
  let fixture
  const ok = (config, data) => ({ config, data: { success: true, data }, headers: {}, status: 200, statusText: 'OK' })
  function setup(role = 'ADMIN', options = {}) {
    requests = []
    fixture = { id: 'user-uuid', name: 'Nama dari API', username: role === 'ADMIN' ? 'test-admin' : null, role, isActive: true,
      teacher: role === 'PENGAJAR' ? { id: 'teacher-uuid', teacherCode: options.teacherCode ?? 'PGJ-TEST' } : null }
    api.defaults.adapter = async (config) => {
      requests.push(config)
      if (config.url === '/auth/login') return ok(config, { accessToken: options.token || token(), tokenType: 'Bearer',
        user: { ...fixture, teacherId: fixture.teacher?.id } })
      return ok(config, options.profile || fixture)
    }
  }

  setup()
  const admin = await auth.login({ username: ' test-admin ', password: 'fixture-password' })
  assert.equal(admin.role, 'admin')
  assert.equal(admin.authSource, 'api')
  assert.equal(admin.name, fixture.name)
  assert.ok(admin.expiresAt > Date.now())
  assert.deepEqual(JSON.parse(requests[0].data), { username: 'test-admin', password: 'fixture-password' })
  assert.equal(requests[0].headers.get('Authorization'), undefined)
  assert.match(requests[1].headers.get('Authorization'), /^Bearer /)
  for (const key of ['password', 'pin', 'accessToken', 'token']) assert.equal(Object.hasOwn(admin, key), false)
  console.log('PASS Admin payload, verified profile, role normalization and memory-only session metadata')

  for (const [teacherCode, pin] of [['PGJ42', '430981'], ['PGJ00', '000123'], ['PGJ0042', '042137'], ['PGJ-ABCDEF12', '108294']]) {
    setup('PENGAJAR', { teacherCode })
    const input = { teacherCode: ` ${teacherCode.toLowerCase()} `, pin }
    assert.deepEqual(validateTeacherLogin(input), {})
    const teacher = await auth.loginTeacher(input)
    assert.equal(teacher.teacherId, 'teacher-uuid')
    assert.equal(teacher.teacherCode, teacherCode)
    assert.equal(teacher.role, 'pengajar')
    assert.deepEqual(requests.map(({ method, url }) => [method, url]), [['post', '/auth/login'], ['get', '/auth/me']])
    assert.deepEqual(JSON.parse(requests[0].data), { teacherCode, pin })
    assert.equal(teacher.name, 'Nama dari API')
    assert.equal(Object.hasOwn(teacher, 'pin'), false)
  }
  console.log('PASS teacher login for PGJ42, PGJ00, PGJ0042 and legacy hyphenated code, including leading-zero PINs')

  for (const [status, text] of [[400, /tidak valid/], [401, /password tidak sesuai/], [403, /ditolak/], [429, /15 menit/], [500, /gangguan/], [503, /gangguan/]]) {
    api.defaults.adapter = async (config) => { throw { response: { status }, config } }
    await assert.rejects(auth.login({ username: 'test-admin', password: 'invalid' }), text)
  }
  api.defaults.adapter = async (config) => { throw { response: { status: 401 }, config } }
  await assert.rejects(auth.loginTeacher({ teacherCode: 'PGJ-TEST', pin: '000123' }), /Kode Pengajar atau PIN tidak sesuai/)
  api.defaults.adapter = async (config) => { throw { code: 'ERR_NETWORK', request: {}, config } }
  await assert.rejects(auth.login({ username: 'test-admin', password: 'fixture' }), /Tidak dapat terhubung/)
  api.defaults.adapter = async (config) => { throw { code: 'ECONNABORTED', request: {}, config } }
  await assert.rejects(auth.login({ username: 'test-admin', password: 'fixture' }), /Waktu koneksi habis/)
  console.log('PASS 400/401/403/429/5xx, teacher credentials, network and timeout failures; no dummy fallback')

  for (const status of [404, 405, 422]) {
    api.defaults.adapter = async config => { throw { response: { status, data: '<html>Not found</html>' }, config } }
    await assert.rejects(auth.login({ username: 'test-admin', password: 'fixture' }), /Respons server tidak valid/)
  }
  api.defaults.adapter = async config => { throw { code: 'ERR_BAD_RESPONSE', config } }
  await assert.rejects(auth.login({ username: 'test-admin', password: 'fixture' }), /Respons server tidak valid/)
  for (const data of ['<html>Login</html>', null, { success: false }, { success: true, data: { tokenType: 'Bearer' } }]) {
    api.defaults.adapter = async config => ({ config, status: 200, headers: {}, data })
    await assert.rejects(auth.login({ username: 'test-admin', password: 'fixture' }), /Respons autentikasi server tidak valid/)
  }
  setup()
  const validLogin = api.defaults.adapter
  api.defaults.adapter = config => config.url === '/auth/login' ? validLogin(config) : Promise.resolve({ config, status: 200, headers: {}, data: '<html>Profile</html>' })
  await assert.rejects(auth.login({ username: 'test-admin', password: 'fixture' }), /Respons profil pengguna tidak valid/)
  console.log('PASS wrong credentials, connection errors, unexpected HTTP/HTML/JSON and malformed profiles remain distinct')

  setup('UNKNOWN')
  await assert.rejects(auth.login({ username: 'test-admin', password: 'fixture' }), /tidak valid/)
  setup('PENGAJAR', { profile: { id: 'user-uuid', role: 'PENGAJAR', isActive: true, teacher: { id: 'different-uuid' } } })
  await assert.rejects(auth.loginTeacher({ teacherCode: 'PGJ-TEST', pin: '000123' }), /tidak valid/)
  setup('ADMIN', { token: token(-10) })
  await assert.rejects(auth.login({ username: 'test-admin', password: 'fixture' }), /tidak valid/)
  assert.equal(auth.tokenExpiresAt('invalid'), null)
  console.log('PASS unknown role, mismatched teacher profile and expired/malformed token fail closed')

  setup()
  await auth.login({ username: 'test-admin', password: 'fixture' })
  let expired = 0
  const unsubscribe = onSessionExpired(() => { expired++ })
  api.defaults.adapter = async (config) => { throw { response: { status: 401 }, config } }
  await assert.rejects(api.get('/auth/me'))
  assert.equal(expired, 1)
  api.defaults.adapter = async (config) => {
    assert.equal(config.headers.get('Authorization'), undefined)
    return ok(config, {})
  }
  await api.get('/auth/me')
  unsubscribe()
  setup()
  await auth.login({ username: 'test-admin', password: 'fixture' })
  clearAccessToken()
  await api.get('/auth/me')
  assert.equal(requests.at(-1).headers.get('Authorization'), undefined)
  console.log('PASS protected-request 401 invalidates session and logout removes Bearer token')

  assert.equal(Object.keys(validateLogin({ username: ' ', password: '' })).length, 2)
  assert.equal(Object.keys(validateTeacherLogin({ teacherCode: '', pin: '' })).length, 2)
  for (const pin of ['12345', '1234567', '12ab56', '123 56']) assert.ok(validateTeacherLogin({ teacherCode: 'PGJ-TEST', pin }).pin)
  assert.deepEqual(validateTeacherLogin({ teacherCode: 'PGJ-TEST', pin: '000123' }), {})
  console.log('PASS empty fields and exactly six numeric PIN digits')

  const values = new Map()
  globalThis.localStorage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) }
  auth.rememberUsername(' test-admin ', true)
  assert.deepEqual([...values.entries()], [['sunar-remembered-username', 'test-admin']])
  assert.equal(auth.readRememberedUsername(), 'test-admin')
  auth.rememberUsername('', false)
  assert.equal(values.size, 0)
  delete globalThis.localStorage
  api.defaults.adapter = originalAdapter
  api.defaults.baseURL = originalBase
  clearAccessToken()
  console.log('PASS remember-me stores only username and can clear it')
} finally { await server.close() }
