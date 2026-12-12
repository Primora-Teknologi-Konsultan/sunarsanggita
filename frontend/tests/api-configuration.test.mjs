// Seluruh pemeriksaan memakai URL fixture, tanpa request ke backend.
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import axios from 'axios'
import { build, loadEnv, normalizePath, resolveConfig } from 'vite'
import { resolveApiBaseUrl } from '../config/api.js'

const frontend = fileURLToPath(new URL('../', import.meta.url))
const fixture = mkdtempSync(join(tmpdir(), 'sunar-api-environment-'))
const configFile = join(frontend, 'vite.config.js')
const previous = { api: process.env.VITE_API_BASE_URL, node: process.env.NODE_ENV }
const config = (command, mode = command === 'build' ? 'production' : 'development') =>
  resolveConfig({ configFile, root: fixture, envDir: fixture, mode, logLevel: 'silent' }, command)
const url = (baseURL, endpoint) => axios.create({ baseURL }).getUri({ url: endpoint })
try {
  assert.equal(resolveApiBaseUrl(), 'http://localhost:3000/api')
  assert.equal(resolveApiBaseUrl('   '), 'http://localhost:3000/api')
  assert.equal(url(resolveApiBaseUrl(), '/auth/login'), 'http://localhost:3000/api/auth/login')
  assert.equal(url(resolveApiBaseUrl(), '/auth/me'), 'http://localhost:3000/api/auth/me')
  assert.equal(resolveApiBaseUrl(' https://sunar-fixture.invalid/api '), 'https://sunar-fixture.invalid/api')
  for (const value of [undefined, '', ' ', '/api', ' /api/ ']) {
    const base = resolveApiBaseUrl(value, { production: true })
    assert.equal(base, '/api')
    assert.equal(url(base, '/auth/login'), '/api/auth/login')
    assert.equal(url(base, '/auth/me'), '/api/auth/me')
    assert.equal(url(base, '/schedules'), '/api/schedules')
  }
  for (const value of ['http://localhost:3000/api', 'http://127.0.0.1:3000/api', 'http://[::1]:3000/api', '/', '/auth', '/apix', '/api/v1', '/api?x=1', '//sunar-fixture.invalid/api', 'https://sunar-fixture.invalid/api']) {
    assert.throws(() => resolveApiBaseUrl(value, { production: true }), /production harus \/api/)
  }
  console.log('PASS development defaults, same-origin production, Docker argument, exact /api prefix and Axios URLs')

  writeFileSync(join(fixture, '.env.local'), 'VITE_API_BASE_URL=http://localhost:3000/api\nVITE_FIXTURE_LABEL=fixture-only\n')
  assert.equal(loadEnv('production', fixture, 'VITE_API_BASE_URL').VITE_API_BASE_URL, previous.api ?? 'http://localhost:3000/api')
  process.env.NODE_ENV = 'development'
  process.env.VITE_API_BASE_URL = ''
  const dev = await config('serve')
  assert.equal(JSON.parse(dev.define['import.meta.env.VITE_API_BASE_URL']), 'http://localhost:3000/api')
  process.env.VITE_API_BASE_URL = 'https://sunar-fixture.invalid/api'
  const mock = await config('serve')
  assert.equal(JSON.parse(mock.define['import.meta.env.VITE_API_BASE_URL']), 'https://sunar-fixture.invalid/api')
  process.env.NODE_ENV = 'production'
  delete process.env.VITE_API_BASE_URL
  for (const mode of ['production', 'development']) {
    const production = await config('build', mode)
    assert.equal(JSON.parse(production.define['import.meta.env.VITE_API_BASE_URL']), '/api')
  }
  process.env.VITE_API_BASE_URL = '/api'
  assert.equal(JSON.parse((await config('build')).define['import.meta.env.VITE_API_BASE_URL']), '/api')
  for (const value of ['http://localhost:3000/api', 'http://127.0.0.1:3000/api', '/', 'https://sunar-fixture.invalid']) {
    process.env.VITE_API_BASE_URL = value
    await assert.rejects(config('build'), /production harus \/api/)
  }
  delete process.env.VITE_API_BASE_URL
  console.log('PASS actual Vite serve/build resolution, ignored development .env.local, explicit Docker override and rejected production misconfiguration')

  writeFileSync(join(fixture, 'index.html'), '<!doctype html><html lang="id"><body><script type="module" src="/entry.js"></script></body></html>')
  writeFileSync(join(fixture, 'entry.js'), 'import { api } from ' + JSON.stringify(normalizePath(join(frontend, 'src/services/api.js'))) + '; globalThis.fixtureApiBase = api.defaults.baseURL;')
  const result = await build({
    configFile, root: fixture, envDir: fixture, logLevel: 'silent',
    build: { write: false, minify: false, rollupOptions: { input: join(fixture, 'index.html') } },
  })
  const bundles = (Array.isArray(result) ? result : [result]).flatMap(bundle => bundle.output).filter(output => output.type === 'chunk')
  assert.ok(bundles.length)
  const code = bundles.map(bundle => bundle.code).join('\n')
  assert.match(code, /baseURL:\s*["']\/api["']/)
  assert.doesNotMatch(code, /http:\/\/localhost:3000\/api/)
  assert.doesNotMatch(code, /http:\/\/127\.0\.0\.1:3000\/api/)
  console.log('PASS real API module production compilation: /api embedded, development localhost absent, no HTTP requests')
} finally {
  if (previous.api === undefined) delete process.env.VITE_API_BASE_URL
  else process.env.VITE_API_BASE_URL = previous.api
  if (previous.node === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = previous.node
  assert.equal(dirname(resolve(fixture)), resolve(tmpdir()))
  assert.ok(resolve(fixture).startsWith(join(resolve(tmpdir()), 'sunar-api-environment-')))
  rmSync(fixture, { recursive: true, force: true })
}
