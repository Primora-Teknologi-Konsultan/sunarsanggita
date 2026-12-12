import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const vite=await createServer({cacheDir:'node_modules/.vite-tests',server:{middlewareMode:true,watch:null},appType:'custom'})
try{
 const {api}=await vite.ssrLoadModule('/src/services/api.js')
 const c=await vite.ssrLoadModule('/src/services/scheduleCancellation.js')
 const s=await vite.ssrLoadModule('/src/services/schedules.js')
 const {default:Capacity}=await vite.ssrLoadModule('/src/components/admin/schedules/ApiScheduleCapacity.jsx')
 const {ScheduleDetails}=await vite.ssrLoadModule('/src/components/admin/schedules/DetailScheduleDialog.jsx')
 const id=n=>'b4000000-0000-4000-8000-'+String(n).padStart(12,'0')
 let sequence=0,raw,mode,calls,release
 function reset(){
 const n=++sequence
 raw={id:id(n),teacherId:id(90),teacher:{id:id(90),user:{name:'Pengajar Fixture'}},instrumentId:id(91),instrument:{id:id(91),name:'Piano'},studioId:id(92),studio:{id:id(92),name:'Studio Fixture'},startsAt:'2044-06-01T08:00:00+08:00',endsAt:'2044-06-01T09:00:00+08:00',updatedAt:'2044-01-01T00:00:00+08:00',status:'DIBUKA',locationType:'STUDIO',capacity:3,recurringScheduleId:id(999),_count:{enrollments:2}}
 raw.enrollments=[1,2,3].map((x)=>({id:id(100+n*10+x),scheduleId:raw.id,studentId:id(200+x),student:{id:id(200+x),name:'Peserta Fixture '+x},confirmationStatus:x===3?'DIBATALKAN':x===2?'DIKONFIRMASI':'MENUNGGU'}))
 mode='success';calls=[];release=null
 }
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
 calls.push({method:config.method,url:config.url,payload:config.data&&JSON.parse(config.data)})
 const ok=data=>({config,status:200,headers:{},data:{success:true,data}})
 if(config.url.endsWith('/history'))return ok([{id:id(800),action:'DIBATALKAN',reason:'Alasan fixture',createdAt:raw.updatedAt,actor:{name:'Admin Fixture'}}])
 assert.equal(config.url,'/schedules/'+raw.id)
 if(config.method==='get')return ok(structuredClone(raw))
 assert.equal(config.method,'patch')
 assert.deepEqual(Object.keys(JSON.parse(config.data)).sort(),['reason','status'])
 assert.equal(JSON.parse(config.data).status,'DIBATALKAN')
 if(mode==='hold')await new Promise(resolve=>{release=resolve})
 if(mode==='timeout')throw {config,code:'ECONNABORTED',request:{}}
 if(mode==='malformed')return ok({id:raw.id})
 if(!['success','hold','wrong-fields'].includes(mode))throw {config,response:{status:Number(mode),data:{message:'Pembatalan ditolak'}}}
 raw.status='DIBATALKAN';if(mode==='wrong-fields')raw.capacity++
 return ok(structuredClone(raw))
 }
 reset();let original=s.scheduleFromApi(raw,true)
 for(const reason of ['',' ','ab','x'.repeat(501)]){assert.ok((await c.cancelSharedSession(original,reason)).error)}
 assert.equal(calls.length,0)
 assert.ok((await c.cancelSharedSession({...original,status:'SELESAI'},'Alasan')).error)
 const roster=structuredClone(raw.enrollments),times=[raw.startsAt,raw.endsAt],series=raw.recurringScheduleId
 let result=await c.cancelSharedSession(original,' Alasan pembatalan ')
 assert.ok(result.saved);assert.equal(calls.filter(x=>x.method==='patch').length,1)
 assert.equal(calls.at(-1).payload.reason,'Alasan pembatalan')
 assert.deepEqual(raw.enrollments,roster);assert.deepEqual([raw.startsAt,raw.endsAt],times);assert.equal(raw.recurringScheduleId,series)
 let canceled=s.scheduleFromApi(raw,true)
 assert.equal(canceled.classUsed,2,'Backend enrollment confirmation counts are preserved, not invented')
 assert.equal(s.activeSessionEnrollments(canceled).length,0)
 assert.equal(s.isActiveScheduleEnrollment(canceled.enrollments[0]),true,'Confirmation is not rewritten by canceling a parent session')
 const rows=s.enrollmentRows(canceled);assert.equal(rows.length,1);assert.equal(rows[0].rowType,'canceled');assert.equal(rows[0].enrollmentId,null);assert.equal(rows[0].classUsed,0);assert.equal(rows[0].classRemaining,0)
 assert.equal(s.apiScheduleStatistics([canceled,{...original,scheduleId:id(901),enrollments:[],classUsed:0}],'2044-06-01').total,1)
 assert.equal(s.filterApiScheduleRows(rows,{day:null,instrument:'',studio:'',search:'Peserta Fixture'}).length,0)
 const reader={capacity(){throw Error('Canceled session must not request capacity')},history:async()=>[]}
 const capacityHtml=renderToStaticMarkup(createElement(Capacity,{slot:canceled,reader}));assert.match(capacityHtml,/Tidak memakai kapasitas aktif/)
 const detail=renderToStaticMarkup(createElement(ScheduleDetails,{schedule:canceled,enrollmentId:null,reader}))
 assert.match(detail,/Tidak ada peserta aktif/);assert.match(detail,/Riwayat Peserta \(3\)/);assert.match(detail,/Konfirmasi Siswa<\/dt><dd>Menunggu/);assert.match(detail,/Konfirmasi Siswa<\/dt><dd>Dikonfirmasi/)
 assert.ok(!/<details[^>]*\bopen/.test(detail))
 await c.cancelSharedSession(original,'Ulang');assert.equal(calls.filter(x=>x.method==='patch').length,1)
 let inspection=await c.inspectSessionCancellation(raw.id);assert.ok(inspection.canceled)
 console.log('PASS only soft-cancel PATCH/status/reason, full roster/history preserved, recurring single occurrence, zero effective participants and capacity, canceled trace row, active-slot statistics and no repeated mutation')
 for(const failure of ['400','401','403','404','409','429','500','timeout','malformed','wrong-fields']){
 reset();original=s.scheduleFromApi(raw,true);mode=failure
 result=await c.cancelSharedSession(original,'Alasan pembatalan')
 assert.ok(result.error);assert.equal(Boolean(result.uncertain),['500','timeout','malformed','wrong-fields'].includes(failure))
 assert.equal(calls.filter(x=>x.method==='patch').length,1)
 if(result.uncertain){await c.cancelSharedSession(original,'Ulang');assert.equal(calls.filter(x=>x.method==='patch').length,1);assert.ok(c.sessionCancellationLock(original.scheduleId))}
 }
 reset();original=s.scheduleFromApi(raw,true);raw.enrollments[0].confirmationStatus='DIBATALKAN'
 result=await c.cancelSharedSession(original,'Data berubah');assert.ok(result.stale);assert.equal(calls.filter(x=>x.method==='patch').length,0)
 reset();original=s.scheduleFromApi(raw,true);raw.status='DIBATALKAN'
 result=await c.cancelSharedSession(original,'Sudah dibatalkan');assert.ok(result.observed);assert.equal(calls.filter(x=>x.method==='patch').length,0)
 reset();original=s.scheduleFromApi(raw,true);mode='hold'
 const first=c.cancelSharedSession(original,'Konfirmasi');while(!release)await new Promise(r=>setTimeout(r,1))
 assert.ok((await c.cancelSharedSession(original,'Konfirmasi')).uncertain)
 release();await first;assert.equal(calls.filter(x=>x.method==='patch').length,1)
 reset();inspection=await c.inspectSessionCancellation(raw.id);assert.equal(inspection.canceled,false);assert.ok(inspection.message.includes('dikunci'));assert.equal(calls.filter(x=>x.method==='patch').length,0)
 assert.ok(calls.every(x=>x.method==='get'))
 console.log('PASS reason/status validation, stale-roster preflight, already-canceled no-op, double-submit memory lock, HTTP errors vs uncertain 5xx/timeout/malformed, GET-only inspection; no DELETE/enrollment mutation')
}finally{await vite.close()}
