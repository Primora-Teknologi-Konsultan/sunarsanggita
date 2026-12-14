import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir:'node_modules/.vite-tests',server:{middlewareMode:true,watch:null},appType:'custom' })
try {
  const { api } = await vite.ssrLoadModule('/src/services/api.js')
  const e = await vite.ssrLoadModule('/src/services/scheduleEditing.js')
  const { scheduleCreationTimes, scheduleCreationIntervals, scheduleDurationOptions } = await vite.ssrLoadModule('/src/services/scheduleCreation.js')
  const { creationCapacityContext } = await vite.ssrLoadModule('/src/utils/creationCapacity.js')
  const { scheduleFromApi } = await vite.ssrLoadModule('/src/services/schedules.js')
  const { createScheduleReader } = await vite.ssrLoadModule('/src/services/scheduleReader.js')
  const id=n=>'a1000000-0000-4000-8000-'+String(n).padStart(12,'0')
  const date='2035-01-01', teacherId=id(90), instrumentId=id(91), studioId=id(92)
  const enrollment=(n,status='MENUNGGU')=>({id:id(100+n),scheduleId:id(1),studentId:id(200+n),student:{id:id(200+n),name:'Siswa Fixture '+n},confirmationStatus:status})
  const base={id:id(1),teacherId,teacher:{id:teacherId,user:{name:'Pengajar Fixture'}},instrumentId,instrument:{id:instrumentId,name:'Piano Fixture'},studioId,studio:{id:studioId,name:'Studio Fixture'},startsAt:date+'T08:00:00+08:00',endsAt:date+'T09:00:00+08:00',updatedAt:date+'T00:00:00+08:00',status:'DIBUKA',capacity:5,locationType:'STUDIO',visitAddress:null,visitNotes:null,recurringScheduleId:id(999),_count:{enrollments:2},enrollments:[enrollment(1),enrollment(2,'DIKONFIRMASI'),enrollment(3,'DIBATALKAN')]}
  const catalogs={teachers:[{id:teacherId,isActive:true,userIsActive:true,instrumentIds:[instrumentId],studioIds:[studioId]},{id:id(93),isActive:true,userIsActive:true,instrumentIds:[instrumentId],studioIds:[studioId]}],studios:[{id:studioId,isActive:true,maxCapacity:8}],instruments:[{id:instrumentId,isActive:true,name:'Piano Fixture'}]}
  let raw=structuredClone(base), mode='success'
  const calls=[]
  api.defaults.baseURL='https://sunar-fixture.invalid/api'
  api.defaults.adapter=async config=>{
    calls.push({url:config.url,method:config.method,params:config.params,payload:config.data?JSON.parse(config.data):null})
    const ok=data=>({config,status:200,headers:{},data:{success:true,data}})
    if(config.url==='/capacity/studios')return ok({...config.params,endTime:'08:30',studios:[{studioId,name:'Studio Fixture',capacity:8,used:config.params.excludeScheduleId?3:5,remaining:config.params.excludeScheduleId?5:3,isFull:false}]})
    if(config.method==='get')return ok(raw)
    assert.equal(config.method,'patch');assert.equal(config.url,'/schedules/'+base.id)
    if(mode==='timeout')throw {config,code:'ECONNABORTED',request:{}}
    if(mode==='malformed')return ok({id:base.id})
    if(mode!=='success')throw {config,response:{status:Number(mode),data:{message:'Jadwal bentrok atau kapasitas tidak tersedia'}}}
    const patch=JSON.parse(config.data);delete patch.reason
    raw={...raw,...patch,...(patch.teacherId ? {teacher:{id:patch.teacherId,user:{name:'Pengajar Pengganti'}}} : {}),updatedAt:date+'T00:01:00+08:00'}
    return ok(raw)
  }
  const original=scheduleFromApi(base,true), form=e.scheduleEditForm(original)
  assert.equal(e.activeEditParticipants(original).length,2)
  assert.equal(e.scheduleEditEligibility(original,Date.parse(base.startsAt)-1),'')
  assert.ok(e.scheduleEditEligibility(original,Date.parse(base.startsAt)))
  for(const status of ['SELESAI','DIBATALKAN'])assert.ok(e.scheduleEditEligibility({...original,status}))
  assert.deepEqual(await e.updateSharedSchedule(form,original,catalogs),{noop:true});assert.equal(calls.length,0)
  assert.deepEqual(e.scheduleEditPatch({...form,reason:'Alasan saja'},original),{})
  assert.ok(e.validateScheduleEdit({...form,capacity:'1'},original,catalogs).capacity)
  assert.ok(e.validateScheduleEdit({...form,reason:'ab'},original,catalogs).reason)
  assert.ok(e.validateScheduleEdit({...form,reason:'x'.repeat(501)},original,catalogs).reason)
  assert.ok(e.validateScheduleEdit({...form,teacherId:id(700)},original,catalogs).teacherId)
  assert.ok(e.validateScheduleEdit({...form,studioId:id(700)},original,catalogs).location)
  assert.ok(e.validateScheduleEdit({...form,date:'2000-01-01'},original,catalogs).date)
  assert.ok(e.validateScheduleEdit({...form,instrumentId:id(700)},original,catalogs).instrument)
  for(const duration of [30,60,90,120])assert.ok(!e.validateScheduleEdit({...form,durationMinutes:String(duration)},original,catalogs).durationMinutes)
  const visit={...form,locationType:'VISIT',studioId:'',visitAddress:'Alamat Visit Fixture',visitNotes:'Pintu samping',reason:'Penyesuaian lokasi'}
  const patch=e.scheduleEditPatch(visit,original)
  assert.equal(patch.studioId,null);assert.equal(patch.locationType,'VISIT');assert.equal(patch.visitNotes,'Pintu samping')
  assert.ok(!('studentId' in patch));assert.ok(!('instrumentId' in patch));assert.ok(!('status' in patch));assert.ok(!('recurringScheduleId' in patch))
  let result=await e.updateSharedSchedule(visit,original,catalogs)
  assert.ok(result.saved);assert.equal(raw.recurringScheduleId,base.recurringScheduleId);assert.deepEqual(raw.enrollments,base.enrollments)
  assert.equal(calls.filter(x=>x.method==='patch').length,1)
  const back=e.scheduleEditPatch({...e.scheduleEditForm(scheduleFromApi(raw,true)),locationType:'STUDIO',studioId},scheduleFromApi(raw,true))
  assert.equal(back.visitAddress,null);assert.equal(back.visitNotes,null)
  console.log('PASS future active session policy, full read-only roster, canceled exclusions, no-op/no reason-only PATCH, catalog/clock/capacity/reason validation, Studio/Visit clearing and preserved series/participants')
  for(const failure of ['400','401','403','404','409','429','500','timeout','malformed']){
    raw=structuredClone(base);mode=failure
    const before=calls.filter(x=>x.method==='patch').length
    result=await e.updateSharedSchedule({...form,startTime:'09:00',reason:'Ubah waktu'},original,catalogs)
    assert.equal(calls.filter(x=>x.method==='patch').length,before+1)
    assert.ok(result.error);assert.equal(Boolean(result.uncertain),['500','timeout','malformed'].includes(failure))
  }
  raw=structuredClone(base);mode='success';raw.enrollments=[...raw.enrollments,enrollment(4)];raw._count.enrollments=3
  const before=calls.filter(x=>x.method==='patch').length
  result=await e.updateSharedSchedule({...form,startTime:'09:00'},original,catalogs)
  assert.equal(result.stale,true);assert.equal(calls.filter(x=>x.method==='patch').length,before)
  raw=structuredClone(base);const desired=e.scheduleEditPatch({...form,startTime:'09:00'},original)
  let inspection=await e.inspectScheduleEdit(base.id,desired);assert.equal(inspection.matches,false)
  raw={...raw,...desired};inspection=await e.inspectScheduleEdit(base.id,desired);assert.equal(inspection.matches,true)
  assert.equal(calls.filter(x=>x.method==='patch').length,before)
  raw = { ...base, endsAt: date + 'T10:30:00+08:00' }
  const longSlot = scheduleFromApi(raw, true), longForm = e.scheduleEditForm(longSlot)
  assert.equal(longForm.durationMinutes, '150')
  assert.deepEqual(scheduleDurationOptions(longSlot.durationMinutes), [30, 60, 90, 120, 150])
  assert.deepEqual(scheduleDurationOptions(original.durationMinutes), [30, 60, 90, 120])
  assert.deepEqual(await e.updateSharedSchedule(longForm, longSlot, catalogs), { noop: true })
  assert.equal(scheduleCreationTimes(longForm), null)
  assert.equal(creationCapacityContext(longForm, catalogs.studios[0]), '')
  assert.ok(creationCapacityContext(longForm, catalogs.studios[0], longSlot.durationMinutes))
  assert.equal(scheduleCreationIntervals(longForm, longSlot.durationMinutes).length, 5)
  assert.ok(e.validateScheduleEdit({ ...longForm, durationMinutes: '180' }, longSlot, catalogs).durationMinutes)
  assert.ok(e.validateScheduleEdit({ ...longForm, startTime: '08:15' }, longSlot, catalogs).startTime)
  assert.deepEqual(scheduleDurationOptions(45), [30, 60, 90, 120])
  assert.equal(e.scheduleEditPatch({ ...longForm, durationMinutes: '90' }, longSlot).endsAt, date + 'T09:30:00+08:00')
  result = await e.updateSharedSchedule({ ...longForm, teacherId: id(93) }, longSlot, catalogs)
  assert.ok(result.saved)
  assert.deepEqual(result.patch, { teacherId: id(93) })
  assert.equal(raw.endsAt, date + 'T10:30:00+08:00')
  const reassignedSlot = scheduleFromApi(raw, true)
  result = await e.updateSharedSchedule({ ...e.scheduleEditForm(reassignedSlot), startTime: '23:00' }, reassignedSlot, catalogs)
  assert.ok(result.saved)
  assert.deepEqual(result.patch, { startsAt: date + 'T23:00:00+08:00', endsAt: '2035-01-02T01:30:00+08:00' })
  console.log('PASS stored 150-minute duration survives teacher and WITA time changes; standard choices, capacity intervals and creation rules remain intact')
  const reader=createScheduleReader()
  await reader.capacity(date,'08:00');await reader.capacity(date,'08:00',{excludeScheduleId:base.id});await reader.capacity(date,'08:00',{excludeScheduleId:id(2)});await reader.capacity(date,'08:00',{excludeScheduleId:base.id})
  const capacityCalls=calls.filter(x=>x.url==='/capacity/studios')
  assert.equal(capacityCalls.length,3);assert.deepEqual(capacityCalls.map(x=>x.params.excludeScheduleId),[undefined,base.id,id(2)])
  reader.clear()
  console.log('PASS single PATCH without retry, clear rejection vs uncertain timeout/5xx/malformed response, stale roster preflight, GET-only reconciliation and separate create/edit/per-session capacity cache keys')
}finally{await vite.close()}
