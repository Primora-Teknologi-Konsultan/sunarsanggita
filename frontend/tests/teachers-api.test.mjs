// Fixture kredensial hanya berada di memori pengujian dan tidak dicetak.
import assert from 'node:assert/strict'
import {randomInt} from 'node:crypto'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

const server = await createServer({ cacheDir: 'node_modules/.vite-tests',server:{middlewareMode:true,watch:null},appType:'custom'})
try {
  const {api,setAccessToken,clearAccessToken} = await server.ssrLoadModule('/src/services/api.js')
  const service = await server.ssrLoadModule('/src/services/teachers.js')
  const {default:MultiSelect} = await server.ssrLoadModule('/src/components/common/MultiSelectField.jsx')
  const {Music} = await import('lucide-react')
  const uuid = number => '50000000-0000-4000-8000-'+String(number).padStart(12,'0')
  const instruments = [{id:uuid(3),name:'Piano Fixture',isActive:true},{id:uuid(4),name:'Gitar Fixture',isActive:true}]
  const studios = [{id:uuid(5),name:'Studio A Fixture',isActive:true},{id:uuid(6),name:'Studio B Fixture',isActive:true}]
  const transientPin = String(randomInt(0,1000000)).padStart(6,'0')
  const raw = {id:uuid(1),teacherCode:'PGJ-FIXTURE',whatsapp:'6281200000034',isActive:true,
    user:{id:uuid(2),name:'Pengajar Fixture',isActive:true,passwordHash:'must-not-leak'},initialPin:transientPin,
    instruments:instruments.map(instrument=>({instrument})),studios:studios.map(studio=>({studio}))}
  const calls = []
  let missingPin = false
  setAccessToken('fixture-access-token')
  api.defaults.adapter = async config => {
    calls.push(config)
    assert.equal(config.headers.get('Authorization'),'Bearer fixture-access-token')
    const row = {...raw}
    if(missingPin) delete row.initialPin
    return {config,status:config.method==='post'?201:200,statusText:'OK',headers:{},data:{success:true,data:config.url==='/teachers'&&config.method==='get'?[row]:row}}
  }
  const [teacher] = await service.getTeachers()
  assert.equal(teacher.name,raw.user.name)
  assert.equal(teacher.id,uuid(1))
  assert.equal(teacher.userId,uuid(2))
  assert.deepEqual(teacher.instrumentIds,instruments.map(row=>row.id))
  assert.deepEqual(teacher.studioIds,studios.map(row=>row.id))
  for(const field of ['initialPin','pin','passwordHash','password','user']) assert.equal(Object.hasOwn(teacher,field),false)
  assert.ok(!JSON.stringify(teacher).includes('must-not-leak'),'Master DTO must exclude password material')
  assert.equal((await service.getTeacher(teacher.id)).teacherCode,raw.teacherCode)
  assert.equal(service.teacherStatus(teacher),'Aktif')
  assert.equal(service.teacherStatus({...teacher,userIsActive:false}),'Tidak aktif')
  console.log('PASS nested profile/relations, teacher vs user UUID, statuses and secret-free master allowlist')

  for(const input of ['0812 0000 0034','+62 (812) 0000-0034','6281200000034']) assert.equal(service.normalizeTeacherWhatsapp(input),'6281200000034')
  for(const input of ['','abc081200000034','0812ext34','+181200000034',81200000034,'6281','62'+'9'.repeat(14)]) assert.equal(service.normalizeTeacherWhatsapp(input),null)
  const form = {name:' Pengajar Fixture ',phone:'0812 0000 0034',instruments:instruments.map(row=>row.id),studios:studios.map(row=>row.id)}
  const catalogs = {instruments,studios}
  assert.deepEqual(service.validateApiTeacher(form,catalogs),{})
  for(const [field,value] of [['name',' '],['name','x'],['name','x'.repeat(101)],['phone','0823x000'],['instruments',[]],['studios',[]],['instruments',[uuid(3),uuid(3)]],['studios',['Studio A Fixture']]]) assert.ok(service.validateApiTeacher({...form,[field]:value},catalogs)[field])
  assert.ok(service.validateApiTeacher(form,{...catalogs,instruments:instruments.map(row=>({...row,isActive:false}))}).instruments)
  assert.deepEqual(service.validateApiTeacher(service.teacherToApiForm(teacher),{instruments:[],studios:[]},teacher),{})
  console.log('PASS Indonesian WhatsApp normalization without numeric coercion, required/name/active-catalog/duplicate UUID validation')

  const created = await service.createTeacher(form)
  assert.ok(created.credentials.initialPin === transientPin,'Initial PIN must be returned only in separate credentials')
  assert.equal(Object.hasOwn(created.teacher,'initialPin'),false)
  assert.deepEqual(JSON.parse(calls.at(-1).data),{name:'Pengajar Fixture',whatsapp:'6281200000034',instrumentIds:form.instruments,studioIds:form.studios})
  const before = calls.length
  const reordered = {...service.teacherToApiForm(teacher),instruments:[...teacher.instrumentIds].reverse(),studios:[...teacher.studioIds].reverse()}
  assert.equal((await service.updateTeacher(teacher,reordered)).unchanged,true)
  assert.equal(calls.length,before)
  await service.updateTeacher(teacher,{...form,name:'Pengajar Revisi',phone:'0812 0000 0035'})
  assert.deepEqual(JSON.parse(calls.at(-1).data),{name:'Pengajar Revisi',whatsapp:'6281200000035'})
  for(const key of ['pin','password','isActive','teacherCode','email']) assert.equal(Object.hasOwn(JSON.parse(calls.at(-1).data),key),false)
  missingPin = true
  const withoutPin = await service.createTeacher(form)
  assert.equal(withoutPin.credentials.initialPin,null)
  api.defaults.adapter = async config => {
    const incomplete = {...raw}
    delete incomplete.teacherCode
    return okResponse(config,incomplete)
  }
  function okResponse(config,data) { return {config,status:201,headers:{},data:{success:true,data}} }
  const missingCode = await service.createTeacher(form)
  assert.equal(missingCode.teacher,null)
  assert.equal(missingCode.credentials.teacherCode,null)
  assert.ok(missingCode.credentials.initialPin === transientPin,'Available credentials stay transient when response is incomplete')
  console.log('PASS create payload, transient credentials, missing-PIN result, set-based no-op PATCH and no secret/status/code changes')

  const markup = renderToStaticMarkup(createElement(MultiSelect,{name:'instruments',label:'Instrumen',placeholder:'Pilih',icon:Music,options:instruments.map(row=>({value:row.id,label:row.name})),value:[uuid(3)],onChange:()=>{}}))
  assert.ok(markup.includes('Hapus Piano Fixture dari Instrumen'))
  assert.ok(markup.includes('Dipilih: Piano Fixture.'))
  const legacy = renderToStaticMarkup(createElement(MultiSelect,{name:'legacy',label:'Instrumen',placeholder:'Pilih',icon:Music,options:['Piano'],value:['Piano'],onChange:()=>{}}))
  assert.ok(legacy.includes('Hapus Piano dari Instrumen'))
  console.log('PASS UUID option labels/chips and backward-compatible string multi-select')

  for(const status of [400,401,403,404,409,429,500]) assert.ok(service.teacherApiError({response:{status,data:{}}},status===500).error)
  const errors=service.teacherApiError({response:{status:400,data:{details:['"body.name" invalid','"body.whatsapp" invalid','"body.instrumentIds" invalid','"body.studioIds" invalid']}}})
  assert.deepEqual(Object.keys(errors.errors).sort(),['instruments','name','phone','studios'])
  assert.match(service.teacherApiError({code:'ECONNABORTED',request:{}},true).error,/Jangan mengulang/)
  let attempts=0
  api.defaults.adapter=async config=>{attempts++;throw{config,request:{},code:'ECONNABORTED'}}
  await assert.rejects(service.createTeacher(form))
  assert.equal(attempts,1)
  api.defaults.adapter=async config=>({config,status:200,headers:{},data:{success:true,data:[]}})
  assert.deepEqual(await service.getTeachers(),[])
  const actions = await server.ssrLoadModule('/src/services/teacherActions.js')
  const time = offset => new Date(Date.now() + offset * 60_000).toISOString()
  const slot = {
    id: uuid(100), teacherId: raw.id, teacher: raw, instrumentId: instruments[0].id,
    instrument: instruments[0], studioId: null, locationType: 'VISIT', visitAddress: 'Alamat fixture',
    startsAt: time(60), endsAt: time(120), updatedAt: time(-60), status: 'DIBUKA', capacity: 1,
    _count: { enrollments: 0 },
  }
  let slots = [], checkFailure = false, conflict = true, patchFailure = false, expectedActive = false
  const actionCalls = []
  api.defaults.adapter = async config => {
    assert.equal(config.headers.get('Authorization'), 'Bearer fixture-access-token')
    actionCalls.push(config.method)
    const ok = data => ({ config, status: 200, headers: {}, data: { success: true, data } })
    if (config.url === '/schedules') {
      assert.deepEqual(config.params, { teacherId: raw.id })
      if (checkFailure) throw { config, response: { status: 500 } }
      return ok(slots)
    }
    assert.equal(config.url, '/teachers/' + raw.id)
    if (config.method === 'delete') {
      if (conflict) throw { config, response: { status: 409, data: { message: 'Pengajar memiliki riwayat jadwal' } } }
      assert.equal(config.data, undefined)
      return { config, status: 204, headers: {}, data: '' }
    }
    assert.equal(config.method, 'patch')
    assert.deepEqual(JSON.parse(config.data), { isActive: expectedActive })
    if (patchFailure) throw { config, code: 'ECONNABORTED', request: {} }
    return ok({ ...raw, isActive: expectedActive, user: { ...raw.user, isActive: expectedActive } })
  }
  await assert.rejects(actions.deleteTeacher(raw.id), error => {
    assert.match(actions.teacherActionError(error, 'delete').error, /riwayat jadwal/)
    return error.response.status === 409
  })
  assert.deepEqual(actionCalls, ['delete'])
  conflict = false
  await actions.deleteTeacher(raw.id)
  const afterDelete = actionCalls.length
  await assert.rejects(actions.deleteTeacher('invalid'))
  assert.equal(actionCalls.length, afterDelete)
  for (const entry of [slot, { ...slot, status: 'DITUTUP', startsAt: time(-60) }]) {
    slots = [entry]
    assert.equal((await actions.deactivateTeacher(raw.id)).blocking.length, 1)
    assert.equal(actionCalls.at(-1), 'get')
  }
  for (const invalid of [null, [{ ...slot, status: 'UNKNOWN' }], [slot, slot]]) {
    slots = invalid
    assert.equal((await actions.deactivateTeacher(raw.id)).checkFailed, true)
    assert.equal(actionCalls.at(-1), 'get')
  }
  checkFailure = true
  assert.equal((await actions.deactivateTeacher(raw.id)).checkFailed, true)
  assert.ok(!actionCalls.includes('patch'), 'No PATCH after an incomplete or blocking check')
  checkFailure = false
  slots = [{ ...slot, status: 'DIBATALKAN' }, { ...slot, id: uuid(101), startsAt: time(-120), endsAt: time(-60) }]
  assert.deepEqual((await actions.deactivateTeacher(raw.id)).teacher, { ...teacher, isActive: false, userIsActive: false })
  assert.deepEqual(actionCalls.slice(-2), ['get','patch'])
  checkFailure = true
  expectedActive = true
  const activateStart = actionCalls.length
  assert.deepEqual(await actions.reactivateTeacher(raw.id), teacher)
  assert.deepEqual(actionCalls.slice(activateStart), ['patch'])
  expectedActive = false
  checkFailure = false
  patchFailure = true
  await assert.rejects(actions.deactivateTeacher(raw.id), error => actions.teacherActionError(error, 'deactivate').uncertain)
  assert.deepEqual(actionCalls.slice(-2), ['get','patch'])
  console.log('PASS DELETE 204, history conflict with no PATCH, active/upcoming checks fail closed, minimal PATCH and uncertain response')
  clearAccessToken()
  console.log('PASS safe validation/auth/conflict/network errors, no POST retry and empty list without dummy fallback')
} finally {await server.close()}
