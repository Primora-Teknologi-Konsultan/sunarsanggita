// Pengujian kontrak dan error memakai adapter Axios tanpa request jaringan.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api, setAccessToken, clearAccessToken } = await server.ssrLoadModule('/src/services/api.js')
  const catalog = await server.ssrLoadModule('/src/services/catalogs.js')
  const studios = await server.ssrLoadModule('/src/services/studios.js')
  const branchId = '10000000-0000-4000-8000-000000000001'
  const id = '20000000-0000-4000-8000-000000000001'
  const row = { id, branchId, name: 'Studio Fixture', address: 'Alamat Studio Fixture', maxCapacity: 8, isActive: false }
  let branchesFail = false
  const calls = []
  const ok = (config, data) => ({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data } })
  setAccessToken('fixture-token')
  api.defaults.adapter = async (config) => {
    calls.push(config)
    assert.equal(config.headers.get('Authorization'), 'Bearer fixture-token')
    if (config.url === '/branches' && branchesFail) throw new Error('Daftar cabang gagal dimuat')
    if (config.url === '/branches') return ok(config, [{ id: branchId, name: 'Cabang Fixture', isActive: true }])
    if (config.url === '/instruments') return ok(config, [{ id, name: 'Piano', isActive: true }])
    return ok(config, config.url === '/studios' && config.method === 'get' ? [row] : row)
  }
  assert.deepEqual(await catalog.getInstruments(), [{ id, name: 'Piano', isActive: true }])
  const branches = await catalog.getBranches()
  assert.deepEqual(catalog.activeStudioBranches(branches), branches)
  assert.deepEqual(catalog.activeStudioBranches([]), [])
  assert.deepEqual(catalog.activeStudioBranches([{ ...branches[0], isActive: false }]), [])
  const multiple = [...branches, { ...branches[0], id }]
  assert.deepEqual(catalog.activeStudioBranches(multiple), multiple)
  branchesFail = true
  await assert.rejects(catalog.getBranches(), /Daftar cabang gagal dimuat/)
  branchesFail = false
  assert.deepEqual(await catalog.getBranches(), branches)

  const [view] = await studios.getStudios()
  assert.equal(view.id, id)
  assert.equal(view.location, row.address)
  assert.equal(view.branchId, branchId)
  assert.equal(view.isActive, false)
  assert.equal((await studios.getStudio(id)).id, id)
  const form = { name: ' Studio Baru ', location: ' Alamat Baru Fixture ', maxCapacity: '9' }
  await studios.createStudio(form, branchId)
  assert.deepEqual(JSON.parse(calls.at(-1).data), { name: 'Studio Baru', address: 'Alamat Baru Fixture', maxCapacity: 9, branchId })
  assert.equal(calls.at(-1).method, 'post')
  const result = await studios.updateStudio(view, form)
  assert.equal(result.unchanged, false)
  assert.deepEqual(JSON.parse(calls.at(-1).data), { name: 'Studio Baru', address: 'Alamat Baru Fixture', maxCapacity: 9 })
  assert.equal(calls.at(-1).method, 'patch')
  assert.equal(Object.hasOwn(JSON.parse(calls.at(-1).data), 'branchId'), false)
  assert.equal(Object.hasOwn(JSON.parse(calls.at(-1).data), 'isActive'), false)
  const count = calls.length
  assert.equal((await studios.updateStudio(view, { name: view.name, location: view.location, maxCapacity: String(view.maxCapacity) })).unchanged, true)
  assert.equal(calls.length, count)
  console.log('PASS studio mapping, UUID, numeric capacity, payload trimming, branch/status preservation and no-op edit without PATCH')

  for (const [field, value] of [['name',' '], ['name','x'], ['name','a'.repeat(101)], ['name',' Visit '], ['location','short'], ['location','x'.repeat(501)], ['maxCapacity',''], ['maxCapacity','0'], ['maxCapacity','-1'], ['maxCapacity','1.5'], ['maxCapacity','2147483648']]) {
    assert.ok(studios.validateApiStudio({ ...form, [field]: value })[field], field + ' must be invalid')
  }
  assert.deepEqual(studios.validateApiStudio(form), {})
  const capacityError = studios.studioApiError({ response: { status:409, data:{message:'Kapasitas tidak boleh lebih kecil dari slot yang sudah ada (6)'} } }, true)
  assert.ok(capacityError.errors.maxCapacity)
  assert.ok(studios.studioApiError({ response:{status:409,data:{message:'Data tersebut sudah terdaftar'}} }, true).errors.name)
  for (const status of [400,401,403,404,429,500]) assert.ok(studios.studioApiError({response:{status,data:{}}}).error)
  assert.match(studios.studioApiError({ code:'ECONNABORTED', request:{} }, true).error, /belum dapat dipastikan/)
  assert.match(studios.studioApiError({ code:'ERR_NETWORK', request:{} }).error, /Tidak dapat memuat/)
  console.log('PASS contract validation, Visit guard, integer bounds, backend capacity/duplicate errors and uncertain-write warning')

  let attempts = 0
  api.defaults.adapter = async (config) => { attempts++; throw {config, code:'ECONNABORTED', request:{}} }
  await assert.rejects(studios.createStudio(form, branchId))
  assert.equal(attempts, 1)
  api.defaults.adapter = async (config) => ok(config, [])
  assert.deepEqual(await studios.getStudios(), [])
  assert.deepEqual(await catalog.getInstruments(), [])
  api.defaults.adapter = async (config) => ok(config, [{ ...row, id:'dummy-studio-id' }])
  await assert.rejects(studios.getStudios(), /Format data katalog/)
  console.log('PASS no POST retry, empty catalogs and rejection of dummy/non-UUID records')
  const actions = await server.ssrLoadModule('/src/services/studioActions.js')
  const time = offset => new Date(Date.now() + offset * 60_000).toISOString()
  const slot = {
    id: branchId, teacherId: branchId, teacher: { id: branchId, user: { name: 'Pengajar Fixture' } },
    instrumentId: branchId, instrument: { id: branchId, name: 'Piano' },
    studioId: id, studio: row, locationType: 'STUDIO', startsAt: time(-60), endsAt: time(60),
    updatedAt: time(-60), status: 'DITUTUP', capacity: 2, _count: { enrollments: 0 },
  }
  const series = { id: branchId, studioId: id, isActive: true, sessions: [] }
  let slots = [], recurring = [], failRecurring = false, conflict = true, failPatch = false, expectedActive = false
  const reads = [], writes = []
  api.defaults.adapter = async config => {
    assert.equal(config.headers.get('Authorization'), 'Bearer fixture-token')
    if (config.method === 'get') {
      reads.push(config.url)
      if (config.url === '/schedules') {
        assert.deepEqual(config.params, { studioId: id })
        return ok(config, slots)
      }
      assert.equal(config.url, '/schedules/recurring')
      if (failRecurring) throw { config, response: { status: 500 } }
      return ok(config, recurring)
    }
    assert.equal(config.url, '/studios/' + id)
    writes.push(config.method)
    if (config.method === 'delete') {
      if (conflict) throw { config, response: { status: 409, data: { message: 'Studio sudah digunakan pada jadwal' } } }
      assert.equal(config.data, undefined)
      return { config, status: 204, headers: {}, data: '' }
    }
    assert.equal(config.method, 'patch')
    assert.deepEqual(JSON.parse(config.data), { isActive: expectedActive })
    if (failPatch) throw { config, code: 'ECONNABORTED', request: {} }
    return ok(config, { ...row, isActive: expectedActive })
  }
  await assert.rejects(actions.deleteStudio(id), error => {
    assert.match(actions.studioActionError(error).error, /digunakan pada jadwal/)
    return error.response.status === 409
  })
  conflict = false
  await actions.deleteStudio(id)
  await assert.rejects(actions.deleteStudio('invalid-id'), /Identitas/)
  slots = [slot]
  assert.deepEqual((await actions.deactivateStudio(id)).blockers, { activeSlots: 1, activeSeries: 0 })
  slots = []
  recurring = [series]
  assert.deepEqual((await actions.deactivateStudio(id)).blockers, { activeSlots: 0, activeSeries: 1 })
  for (const invalid of [null, [{ ...series, isActive: undefined }], [series, series], [{ ...series, studioId: undefined }]]) {
    recurring = invalid
    assert.equal((await actions.deactivateStudio(id)).checkFailed, true)
  }
  failRecurring = true
  assert.equal((await actions.deactivateStudio(id)).checkFailed, true)
  assert.deepEqual(writes, ['delete', 'delete'])
  failRecurring = false
  recurring = [{ ...series, isActive: false }]
  slots = [{ ...slot, status: 'DIBATALKAN' }]
  assert.deepEqual((await actions.deactivateStudio(id)).studio, view)
  assert.deepEqual(reads.slice(-2), ['/schedules','/schedules/recurring'])
  assert.deepEqual(writes, ['delete', 'delete', 'patch'])
  failPatch = true
  await assert.rejects(actions.deactivateStudio(id), error => actions.studioActionError(error).uncertain)
  assert.deepEqual(writes, ['delete', 'delete', 'patch', 'patch'])
  failPatch = false
  failRecurring = true
  expectedActive = true
  const activateReads = reads.length
  assert.deepEqual(await actions.reactivateStudio(id), { ...view, isActive: true })
  assert.equal(reads.length, activateReads)
  assert.equal(writes.at(-1), 'patch')
  console.log('PASS DELETE 204 and 409, blocked active slot or recurring reference, incomplete GET prevents PATCH, minimal isActive payload and no automatic retry')
  clearAccessToken()
} finally { await server.close() }
