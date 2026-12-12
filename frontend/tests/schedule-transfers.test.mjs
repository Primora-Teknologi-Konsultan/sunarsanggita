import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
 const {api}=await vite.ssrLoadModule('/src/services/api.js')
 const t=await vite.ssrLoadModule('/src/services/scheduleTransfers.js')
 const {scheduleFromApi}=await vite.ssrLoadModule('/src/services/schedules.js')
 const {createScheduleReader}=await vite.ssrLoadModule('/src/services/scheduleReader.js')
 const id=n=>'b1000000-0000-4000-8000-'+String(n).padStart(12,'0')
 const instrument={id:id(90),name:'Piano Fixture',isActive:true}
 const student={id:id(101),name:'Siswa Dipindahkan',status:'AKTIF',whatsapp:'6281200000001',guardianId:null,guardian:null,instruments:[{instrument,isPrimary:true}]}
 const teacher={id:id(80),user:{name:'Pengajar Fixture'}},studio={id:id(81),name:'Studio Fixture'}
 const slot=(n)=>({id:id(n),teacherId:teacher.id,teacher,instrumentId:instrument.id,instrument,studioId:studio.id,studio,startsAt:'2042-04-01T08:00:00+08:00',endsAt:'2042-04-01T09:30:00+08:00',updatedAt:'2042-01-01T00:00:00+08:00',status:'DIBUKA',capacity:4,locationType:'STUDIO',_count:{enrollments:2},enrollments:[]})
 let source,target,enrollment,mode,serial=200,calls=[],hold
 function reset(){
  source=slot(1);target=slot(2)
  enrollment={id:id(++serial),scheduleId:source.id,studentId:student.id,student:{id:student.id,name:student.name},confirmationStatus:'MENUNGGU',attendanceStatus:'BELUM_DICATAT'}
  source.enrollments=[{...enrollment},{id:id(105),scheduleId:source.id,studentId:id(106),student:{id:id(106),name:'Peserta Lain'},confirmationStatus:'DIKONFIRMASI'}]
  target.enrollments=[];target._count.enrollments=0
  mode='success';calls=[]
 }
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
  calls.push({method:config.method,url:config.url,params:config.params,payload:config.data&&JSON.parse(config.data)})
  const ok=data=>({config,status:200,headers:{},data:{success:true,data}})
  if(config.method==='post'){
   assert.equal(config.url,'/enrollments/'+enrollment.id+'/transfer')
   assert.deepEqual(Object.keys(JSON.parse(config.data)).sort(),['reason','targetScheduleId'])
   if(mode==='hold')await new Promise(resolve=>{hold=resolve})
   if(mode==='timeout')throw {config,code:'ECONNABORTED',request:{}}
   if(mode==='malformed')return ok({})
   if(mode!=='success'&&mode!=='hold')throw {config,response:{status:Number(mode),data:{message:'Bentrok atau kapasitas penuh'}}}
   enrollment={...enrollment,confirmationStatus:'DIBATALKAN'}
   source.enrollments[0].confirmationStatus='DIBATALKAN'
   const added={...enrollment,id:id(900),scheduleId:target.id,confirmationStatus:'MENUNGGU',attendanceStatus:'BELUM_DICATAT'}
   target.enrollments.push(added)
   return ok({sourceEnrollmentId:enrollment.id,sourceScheduleId:source.id,targetScheduleId:target.id,enrollment:added})
  }
  if(config.url==='/enrollments/'+enrollment.id)return ok(enrollment)
  if(config.url==='/students/'+student.id)return ok(student)
  if(config.url==='/schedules/'+source.id)return ok(source)
  if(config.url==='/schedules/'+target.id)return ok(target)
  if(config.url==='/capacity/studios')return ok({...config.params,endTime:'08:30',studios:[{studioId:studio.id,name:studio.name,capacity:3,used:3,remaining:0,isFull:true}]})
  throw Error('Forbidden fixture request '+config.url)
 }
 reset()
 let context=await t.getTransferContext(enrollment.id,source.id),dest=scheduleFromApi(target,true)
 assert.equal(t.transferSourceError(context.enrollment,context.source,context.student),'')
 for(const attendanceStatus of ['HADIR','TIDAK_HADIR'])assert.ok(t.transferSourceError({...context.enrollment,attendanceStatus},context.source,context.student))
 assert.ok(t.transferSourceError({...context.enrollment,confirmationStatus:'DIBATALKAN'},context.source,context.student))
 assert.ok(t.transferSourceError(context.enrollment,{...context.source,status:'SELESAI'},context.student))
 assert.ok(t.transferTargetError(context.source,context.source,context.student))
 for(const patch of [{status:'DITUTUP'},{classRemaining:0},{instrumentId:id(999)},{enrollments:[{studentId:student.id,confirmationStatus:'MENUNGGU'}]}])assert.ok(t.transferTargetError({...dest,...patch},context.source,context.student))
 assert.equal(t.transferTargetError({...dest,enrollments:[{studentId:student.id,confirmationStatus:'DIBATALKAN'}]},context.source,context.student),'')
 assert.throws(()=>t.transferRange('2042-04-02','2042-04-01'))
 assert.deepEqual(t.transferRange('2042-04-01','2042-04-02'),{from:'2042-04-01T00:00:00+08:00',to:'2042-04-02T23:59:59.999+08:00'})
 assert.equal(t.transferCapacityIntervals(dest).length,3)
 const reader=createScheduleReader()
 let cap=await t.previewTransferCapacity(reader,context.source,dest)
 assert.equal(cap.remaining,1);assert.equal(cap.available,true)
 cap=await t.previewTransferCapacity(reader,{...context.source,studioId:id(88)},dest)
 assert.equal(cap.available,false)
 const before=calls.length;cap=await t.previewTransferCapacity(reader,context.source,{...dest,locationType:'visit'})
 assert.equal(cap.available,true);assert.equal(calls.length,before)
 assert.equal(calls.filter(c=>c.url==='/capacity/studios').length,3)
 assert.ok(calls.filter(c=>c.url==='/capacity/studios').every(c=>!c.params.excludeScheduleId))
 reader.clear()
 const otherBefore=structuredClone(source.enrollments[1]),sourceTimes=[source.startsAt,source.endsAt],targetTimes=[target.startsAt,target.endsAt]
 let result=await t.transferStudent(context,dest,' Jadwal siswa berubah ')
 assert.ok(result.saved);assert.equal(calls.filter(c=>c.method==='post').length,1)
 assert.deepEqual(source.enrollments[1],otherBefore);assert.deepEqual([source.startsAt,source.endsAt],sourceTimes);assert.deepEqual([target.startsAt,target.endsAt],targetTimes)
 assert.equal(result.saved.studentId,student.id);assert.equal(result.saved.sourceEnrollmentId,context.enrollment.enrollmentId)
 assert.equal((await t.transferStudent(context,dest,'Ulang')).uncertain,true)
 assert.equal(calls.filter(c=>c.method==='post').length,1)
 console.log('PASS actual payload, source attendance/status/contact guards, target instrument/duplicate/class checks, canceled target reactivation allowed, WITA search, full-interval physical capacity, only one released seat, Visit no request, same-session dedup and one-student response')
 for(const failure of ['400','401','403','404','409','429','500','timeout','malformed']){
  reset();context=await t.getTransferContext(enrollment.id,source.id);dest=scheduleFromApi(target,true);mode=failure
  result=await t.transferStudent(context,dest,'Alasan pemindahan')
  assert.ok(result.error);assert.equal(Boolean(result.uncertain),['500','timeout','malformed'].includes(failure))
  assert.equal(calls.filter(c=>c.method==='post').length,1)
  if(result.uncertain){await t.transferStudent(context,dest,'Ulang');assert.equal(calls.filter(c=>c.method==='post').length,1);assert.ok(t.transferLock(context.enrollment.enrollmentId))}
 }
 reset();context=await t.getTransferContext(enrollment.id,source.id);dest=scheduleFromApi(target,true);source.enrollments.push({id:id(888),studentId:id(889),scheduleId:source.id,student:{id:id(889),name:'Baru'},confirmationStatus:'MENUNGGU'})
 result=await t.transferStudent(context,dest,'Data berubah');assert.equal(result.stale,true);assert.equal(calls.filter(c=>c.method==='post').length,0)
 reset();context=await t.getTransferContext(enrollment.id,source.id);dest=scheduleFromApi(target,true)
 result=await t.transferStudent(context,dest,' ');assert.ok(result.error);assert.equal(calls.filter(c=>c.method==='post').length,0)
 result=await t.transferStudent(context,dest,'x'.repeat(1001));assert.ok(result.error)
 mode='hold';const first=t.transferStudent(context,dest,'Pindahkan');while(!hold)await new Promise(r=>setTimeout(r,1))
 const second=await t.transferStudent(context,dest,'Pindahkan');assert.ok(second.uncertain);hold();await first
 assert.equal(calls.filter(c=>c.method==='post').length,1)
 let inspection=await t.inspectTransfer(context,target.id);assert.equal(inspection.moved,true)
 target.enrollments=[];inspection=await t.inspectTransfer(context,target.id);assert.equal(inspection.moved,false)
 assert.equal(calls.filter(c=>c.method==='post').length,1)
 console.log('PASS single POST, 400/401/403/404/409/429, uncertain 5xx/timeout/malformed lock across remount, stale roster, required reason, double-submit lock and GET-only reconciliation without false transaction claims')
} finally {await vite.close()}
