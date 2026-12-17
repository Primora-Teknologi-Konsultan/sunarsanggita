import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const server = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api, setAccessToken, clearAccessToken } = await server.ssrLoadModule('/src/services/api.js')
  const service = await server.ssrLoadModule('/src/services/students.js')
  const guardianService = await server.ssrLoadModule('/src/services/guardians.js')
  const { default: Fields } = await server.ssrLoadModule('/src/components/admin/students/StudentFormFields.jsx')
  const uuid = (n) => '60000000-0000-4000-8000-' + String(n).padStart(12, '0')
  const catalog = [{ id: uuid(3), name: 'Piano Fixture', isActive: true }, { id: uuid(4), name: 'Gitar Fixture', isActive: true }]
  const guardian = { id: uuid(2), name: 'Wali Fixture', whatsapp: '6281200000040', students: [] }
  const raw = { id: uuid(1), name: 'Siswa Fixture', whatsapp: null, guardianId: guardian.id, guardian, status: 'AKTIF', nickname: 'Preserve', notes: 'Keep notes', instruments: [{ instrument: catalog[0], isPrimary: true }] }
  let guardians = [guardian], failStudent = false, guardianRace = false, guardianTimeout = false, studentTimeout = false, empty = false
  const calls = []
  let deleteResponse = 204
  setAccessToken('fixture-access-token')
  api.defaults.adapter = async (config) => {
    assert.equal(config.headers.get('Authorization'), 'Bearer fixture-access-token')
    calls.push({ method: config.method, url: config.url, body: config.data ? JSON.parse(config.data) : null })
    const reject = (status, message) => { throw Object.assign(new Error(message), { config, response: { status, data: { success: false, message }, config } }) }
    if (config.method === 'delete') {
      if (deleteResponse === 409) reject(409, 'Siswa memiliki riwayat pendaftaran; ubah status menjadi NONAKTIF')
      return { config, status: deleteResponse, headers: {}, data: '' }
    }
    let data
    if (config.url === '/guardians' && config.method === 'get') data = guardians
    else if (config.url.startsWith('/guardians/') && config.method === 'get') data = guardians.find((row) => row.id === config.url.split('/').at(-1)) || guardian
    else if (config.url === '/guardians' && config.method === 'post') {
      if (guardianTimeout) throw Object.assign(new Error('Timeout'), { code: 'ECONNABORTED', request: {}, config })
      const body = JSON.parse(config.data)
      const created = { id: uuid(8), ...body }
      guardians.push(created)
      if (guardianRace) reject(409, 'Data tersebut sudah terdaftar')
      data = created
    } else if (config.url.endsWith('/status-history')) data = [{ id: uuid(9), previousStatus: 'AKTIF', newStatus: 'CUTI', reason: 'Alasan fixture', createdAt: '2026-12-08T00:00:00Z', actor: { id: uuid(10), name: 'Admin Fixture' } }]
    else if (config.method === 'post' || config.method === 'patch') {
      if (studentTimeout) throw Object.assign(new Error('Timeout'), { code: 'ECONNABORTED', request: {}, config })
      if (failStudent) reject(400, 'Data siswa ditolak fixture')
      const body = JSON.parse(config.data)
      const guardianId = Object.hasOwn(body, 'guardianId') ? body.guardianId : raw.guardianId
      data = { ...raw, ...body, id: raw.id, guardianId, guardian: guardianId ? guardians.find((row) => row.id === guardianId) : null }
    } else data = config.url === '/students' ? (empty ? [] : [raw]) : raw
    return { config, status: config.method === 'post' ? 201 : 200, statusText: 'OK', headers: {}, data: { success: true, data } }
  }
  const [student] = await service.getStudents()
  assert.equal(student.primaryInstrumentId, catalog[0].id)
  assert.equal(student.guardian.name, guardian.name)
  assert.equal(student.status, 'AKTIF')
  assert.equal((await service.getStudent(student.id)).id, student.id)
  assert.equal((await guardianService.getGuardian(guardian.id)).id, guardian.id)
  assert.equal((await service.getStudentStatusHistory(student.id))[0].newStatus, 'CUTI')
  assert.ok(!Object.hasOwn(student, 'notes'), 'Adapter keeps only UI data; PATCH must not overwrite omitted fields')
  assert.throws(() => service.studentFromApi({ ...raw, id: 'dummy-id' }))
  assert.throws(() => service.studentFromApi({ ...raw, guardianId: uuid(20) }))
  console.log('PASS authenticated student/guardian/detail/history DTOs, UUID and nested primary relation validation')

  const own = { ...service.studentToApiForm(), name: ' Siswa Baru ', instrument: catalog[0].id, whatsapp: '0812 0000 0041' }
  assert.deepEqual(service.validateApiStudent(own, catalog, []), {})
  assert.deepEqual(service.studentPayload(own), { name: 'Siswa Baru', instrumentIds: [catalog[0].id], whatsapp: '6281200000041', guardianId: null })
  for (const phone of ['0812 0000 0041', '+62 (812) 0000-0041', '6281200000041']) assert.equal(service.studentPayload({ ...own, whatsapp: phone }).whatsapp, '6281200000041')
  for (const [field, value] of [['name',' '],['name','x'],['name','x'.repeat(101)],['instrument','Piano'],['whatsapp',''],['whatsapp','0812ext4'],['contactType','invalid']]) assert.ok(service.validateApiStudent({ ...own, [field]: value }, catalog, [])[field])
  const beforeInvalid = calls.length
  assert.ok((await service.saveStudentWithGuardian({ form: { ...own, name: '' }, instruments: catalog, guardians: [] })).errors.name)
  assert.equal(calls.length, beforeInvalid)
  console.log('PASS required/name/active-instrument/contact validation before any request and lossless string phone normalization')

  const edit = service.studentToApiForm(student)
  assert.equal(edit.status, 'AKTIF')
  assert.equal(edit.statusReason, '')
  const statuses = ['CALON', 'TRIAL_TERJADWAL', 'TRIAL_SELESAI', 'MENUNGGU_KEPUTUSAN', 'AKTIF', 'CUTI', 'BERHENTI', 'TIDAK_LANJUT', 'NONAKTIF']
  assert.deepEqual(Object.keys(service.studentStatusLabels), statuses)
  for (const status of statuses) {
    const candidate = { ...edit, status, statusReason: '  Alasan uji  ' }
    assert.deepEqual(service.validateApiStudent(candidate, catalog, [guardian], student), {})
    assert.deepEqual(service.studentPatch(student, candidate, guardian.id),
      status === student.status ? {} : { status, statusReason: 'Alasan uji' })
  }
  assert.deepEqual(service.studentPayload({ ...own, status: 'CALON', statusReason: 'Uji' }), service.studentPayload(own))
  assert.ok(service.validateApiStudent({ ...edit, status: 'UNKNOWN' }, catalog, [guardian], student).status)
  assert.ok(service.validateApiStudent({ ...edit, status: 'CUTI', statusReason: 'x'.repeat(2001) }, catalog, [guardian], student).statusReason)
  assert.deepEqual(service.studentPatch(student, { ...edit, status: 'CUTI', statusReason: ' ' }, guardian.id), { status: 'CUTI' })
  assert.deepEqual(service.studentPatch(student, { ...edit, statusReason: 'Uji', name: 'Revisi' }, guardian.id), { name: 'Revisi' })
  const savedStatus = await service.saveStudentWithGuardian({ form: { ...edit, status: 'CUTI', statusReason: '  Alasan uji  ' }, original: student, instruments: catalog, guardians: [guardian] })
  assert.equal(savedStatus.student.status, 'CUTI')
  assert.deepEqual(calls.at(-1), { method: 'patch', url: '/students/' + student.id, body: { status: 'CUTI', statusReason: 'Alasan uji' } })
  console.log('PASS nine recognized statuses, checked optional reason and minimal PATCH, creation keeps backend default')
  assert.deepEqual(service.studentPatch(student, edit, guardian.id), {})
  assert.deepEqual(service.studentPatch(student, { ...edit, name: 'Revisi' }, guardian.id), { name: 'Revisi' })
  const countBeforeNoop = calls.filter((row) => row.method === 'patch').length
  assert.equal((await service.saveStudentWithGuardian({ form: edit, original: student, instruments: catalog, guardians: [guardian] })).unchanged, true)
  assert.equal(calls.filter((row) => row.method === 'patch').length, countBeforeNoop)
  assert.ok(service.validateApiStudent({ ...edit, contactType: 'self' }, catalog, [guardian], student).whatsapp)
  assert.deepEqual(service.studentPatch(student, { ...edit, contactType: 'self', whatsapp: '081200000041' }), { guardianId: null, whatsapp: '6281200000041' })
  const multi = service.studentFromApi({ ...raw, instruments: [...raw.instruments, { instrument: catalog[1], isPrimary: false }] })
  const multiForm = service.studentToApiForm(multi)
  assert.deepEqual(service.studentPatch(multi, { ...multiForm, name: 'Nama Revisi' }, guardian.id), { name: 'Nama Revisi' })
  assert.ok(service.validateApiStudent({ ...multiForm, instrument: catalog[1].id }, catalog, [guardian], multi).instrument)
  assert.throws(() => service.studentPatch(multi, { ...multiForm, instrument: catalog[1].id }, guardian.id))
  assert.deepEqual(service.validateApiStudent(edit, [{ ...catalog[0], isActive: false }], [guardian], student), {})
  console.log('PASS no-op skips PATCH, precise patch preserves status/extra fields, guardian detachment requires own phone, and multi-instrument relations cannot be lost')

  const formNewGuardian = { ...own, contactType: 'guardian', whatsapp: '', guardianMode: 'new', guardianName: ' Wali Baru ', guardianPhone: '0812 0000 0042' }
  let retained
  const onGuardianCreated = (row) => { retained = row }
  failStudent = true
  const partial = await service.saveStudentWithGuardian({ form: formNewGuardian, instruments: catalog, guardians: [guardian], onGuardianCreated })
  assert.ok(partial.error.includes('berhasil dibuat'))
  assert.equal(retained.id, uuid(8))
  const guardianPosts = calls.filter((row) => row.url === '/guardians' && row.method === 'post').length
  const retryForm = { ...formNewGuardian, guardianMode: 'existing', guardianId: retained.id, guardianName: '', guardianPhone: '' }
  failStudent = false
  const retry = await service.saveStudentWithGuardian({ form: retryForm, instruments: catalog, guardians: [...guardians], onGuardianCreated })
  assert.equal(retry.student.guardianId, retained.id)
  assert.equal(calls.filter((row) => row.url === '/guardians' && row.method === 'post').length, guardianPosts)
  const duplicate = await service.saveStudentWithGuardian({ form: formNewGuardian, instruments: catalog, guardians: [...guardians] })
  assert.equal(duplicate.duplicateGuardian.id, retained.id)
  assert.equal(calls.filter((row) => row.url === '/guardians' && row.method === 'post').length, guardianPosts)
  guardians = [guardian]; guardianRace = true
  const raced = await service.saveStudentWithGuardian({ form: formNewGuardian, instruments: catalog, guardians: [guardian] })
  assert.equal(raced.duplicateGuardian.id, uuid(8))
  guardianRace = false
  console.log('PASS partial creation retains confirmed guardian UUID for retry; duplicate lookup and concurrent 409 require explicit existing-guardian selection')

  guardians = [guardian]; guardianTimeout = true
  const beforeTimeout = calls.length
  const timed = await service.saveStudentWithGuardian({ form: formNewGuardian, instruments: catalog, guardians: [guardian] })
  assert.ok(timed.error.includes('Hasil pembuatan wali belum dapat dipastikan'))
  assert.equal(calls.slice(beforeTimeout).filter((row) => row.method === 'post').length, 1)
  guardianTimeout = false; studentTimeout = true
  const beforeStudentTimeout = calls.length
  const uncertain = await service.saveStudentWithGuardian({ form: own, instruments: catalog, guardians: [] })
  assert.ok(uncertain.error.includes('belum dapat dipastikan'))
  assert.equal(calls.slice(beforeStudentTimeout).filter((row) => row.method === 'post').length, 1)
  studentTimeout = false
  empty = true; assert.deepEqual(await service.getStudents(), []); empty = false
  for (const status of [400,401,403,404,409,429,500]) assert.ok(service.studentApiError({ response: { status, data: {} } }).error)
  assert.ok(service.studentApiError({ request: {}, code: 'ERR_NETWORK' }).error.includes('Tidak dapat memuat'))
  assert.ok(!calls.some((row) => row.method === 'delete'))
  assert.ok(!calls.some((row) => row.url.startsWith('/guardians') && row.method === 'patch'))
  console.log('PASS timeout never retries POST, empty and network/auth/conflict/server errors, no DELETE or implicit shared-guardian edits')

  const markup = renderToStaticMarkup(createElement(Fields, { form: own, errors: { whatsapp: 'Nomor wajib diisi' }, onChange: () => {}, instruments: { status: 'success', data: catalog }, guardians: { status: 'success', data: [] }, disabled: false }))
  assert.ok(markup.includes('name="contactType"'))
  assert.ok(markup.includes('<fieldset'))
  assert.ok(markup.includes('for="new-student-whatsapp"'))
  assert.ok(markup.includes('aria-describedby="new-student-whatsapp-help new-student-whatsapp-error"'))
  assert.ok(!markup.includes('name="guardianName"'))
  assert.ok(!markup.includes('name="status"'))
  const editMarkup = renderToStaticMarkup(createElement(Fields, { form: edit, student, errors: {}, onChange: () => {}, instruments: { status: 'success', data: catalog }, guardians: { status: 'success', data: [guardian] }, disabled: false }))
  assert.ok(editMarkup.indexOf('for="new-schedule-instrument"') < editMarkup.indexOf('for="new-schedule-status"'))
  assert.ok(editMarkup.includes('for="new-schedule-status"'))
  assert.ok(!editMarkup.includes('name="statusReason"'))
  for (const label of ['Data Wali', 'Wali Terdaftar', 'Wali Baru']) assert.ok(editMarkup.includes(label))
  const withReason = renderToStaticMarkup(createElement(Fields, { form: { ...edit, status: 'CUTI' }, student, errors: { statusReason: 'Alasan terlalu panjang' }, onChange: () => {}, instruments: { status: 'success', data: catalog }, guardians: { status: 'success', data: [guardian] }, disabled: false }))
  assert.ok(withReason.includes('for="student-status-reason"'))
  assert.ok(withReason.includes('aria-describedby="student-status-reason-error"'))
  console.log('PASS semantic radio group, labels and associated errors, status selector in Edit, conditional reason and no status selector in Add')
  const actionCalls = calls.length
  deleteResponse = 409
  await assert.rejects(service.deleteStudent(student.id), error => {
    assert.match(service.studentActionError(error, 'delete').error, /riwayat pendaftaran/)
    assert.match(service.studentActionError(error, 'delete').error, /Data siswa tetap tersimpan/)
    return error.response.status === 409
  })
  assert.deepEqual(calls.slice(actionCalls), [{ method: 'delete', url: '/students/' + student.id, body: null }])
  deleteResponse = 200
  await assert.rejects(service.deleteStudent(student.id), /belum dapat dipastikan/)
  deleteResponse = 204
  await service.deleteStudent(student.id)
  assert.deepEqual(calls.at(-1), { method: 'delete', url: '/students/' + student.id, body: null })
  const inactive = await service.deactivateStudent(student.id, '  Alasan fixture  ')
  assert.deepEqual(calls.at(-1), { method: 'patch', url: '/students/' + student.id, body: { status: 'NONAKTIF', statusReason: 'Alasan fixture' } })
  assert.deepEqual(inactive, { ...student, status: 'NONAKTIF' })
  await service.deactivateStudent(student.id, ' ')
  assert.deepEqual(calls.at(-1).body, { status: 'NONAKTIF' })
  assert.deepEqual(await service.reactivateStudent(student.id), student)
  assert.deepEqual(calls.at(-1), { method: 'patch', url: '/students/' + student.id, body: { status: 'AKTIF' } })
  const invalidActionCalls = calls.length
  await assert.rejects(service.deactivateStudent(student.id, 'a'.repeat(2001)), /2.000/)
  await assert.rejects(service.deleteStudent('invalid-id'), /Identitas/)
  assert.equal(calls.length, invalidActionCalls)
  assert.equal(service.studentActionError({ response: { status: 500 } }, 'deactivate').uncertain, true)
  console.log('PASS authorized DELETE 204 without JSON, no automatic PATCH on conflict, and minimal NONAKTIF payload with optional reason and relations preserved')
  clearAccessToken()
} finally { await server.close() }
