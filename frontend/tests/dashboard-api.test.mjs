import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api } = await vite.ssrLoadModule('/src/services/api.js')
  const { createDashboardReader, DASHBOARD_DETAIL_LIMIT, getUpcomingDashboardSchedules } = await vite.ssrLoadModule('/src/services/dashboard.js')
  const { getDashboardNotifications } = await vite.ssrLoadModule('/src/services/notifications.js')
  const u = await vite.ssrLoadModule('/src/utils/dashboardApi.js')
  const d = await vite.ssrLoadModule('/src/utils/scheduleDates.js')
  const id = n => '96000000-0000-4000-8000-'+String(n).padStart(12,'0')
  const date = '2026-12-15'
  const enrollment = (slot, student, status = 'MENUNGGU') => ({ id: id(slot*100+student), scheduleId: id(slot), studentId: id(20000+student), student: { id: id(20000+student), name: 'Siswa Fixture '+student }, confirmationStatus: status })
  const slot = (n, extra = {}) => ({ id:id(n), startsAt:date+'T08:00:00+08:00', endsAt:date+'T09:00:00+08:00', updatedAt:date+'T00:00:00+08:00', status:'DIBUKA', capacity:5, teacherId:id(9000), teacher:{id:id(9000),user:{name:'Pengajar Fixture'}}, instrumentId:id(9001), instrument:{id:id(9001),name:'Piano Fixture'}, studioId:id(9002), studio:{id:id(9002),name:'Studio Fixture'}, locationType:'STUDIO', _count:{enrollments:2}, enrollments:[enrollment(n,1),enrollment(n,2),enrollment(n,3,'DIBATALKAN')], ...extra })
  let records = [slot(1),slot(2,{locationType:'VISIT',studioId:null,studio:null,visitAddress:'Alamat Visit Fixture',enrollments:[enrollment(2,1)],_count:{enrollments:1}}),slot(3,{enrollments:[],_count:{enrollments:0}}),slot(4,{status:'DIBATALKAN'})]
  let failedId=null, held=false, releases=[], active=0, peak=0, notificationMode='full', capacityMode='full'
  const calls=[]
  api.defaults.adapter=async config=>{
    assert.equal(config.method,'get','Dashboard must be GET-only')
    calls.push({url:config.url,params:config.params});active++;peak=Math.max(peak,active)
    try {
      if(held)await new Promise((resolve,reject)=>{const abort=()=>reject(Object.assign(new Error('aborted'),{code:'ERR_CANCELED'}));config.signal?.addEventListener('abort',abort,{once:true});releases.push(()=>{config.signal?.removeEventListener('abort',abort);resolve()});if(config.signal?.aborted)abort()})
      await new Promise(resolve=>setTimeout(resolve,2))
      const ok=(data,meta)=>({config,status:200,headers:{},data:{success:true,data,...(meta?{meta}: {})}})
      if(config.url==='/schedules')return ok(records)
      if(config.url.startsWith('/schedules/')){
        const value=records.find(row=>row.id===config.url.split('/').at(-1))
        if(value?.id===failedId)throw {config,response:{status:500,data:{}}}
        return ok(value)
      }
      if(config.url==='/notifications'){
        const summary=notificationMode==='empty'?{TERJADWAL:0,DIPROSES:0,TERKIRIM:0,GAGAL:0}:{TERJADWAL:120,DIPROSES:2,TERKIRIM:3,GAGAL:4}
        const data=notificationMode==='empty'?[]:Array.from({length:100},(_,n)=>({id:id(30000+n),type:config.params.type,recipient:['SISWA','WALI','PENGAJAR'][n%3],status:['TERJADWAL','DIPROSES','TERKIRIM','GAGAL'][n<4?n:0],scheduledAt:date+'T08:00:00+08:00',createdAt:date+'T00:00:00+08:00',sentAt:null,enrollment:{student:{name:'Siswa Fixture',guardian:{name:'Wali Fixture'}}},targetPhone:'NOT_RETAINED',message:'NOT_RETAINED'}))
        return ok(data,{summary})
      }
      if(config.url==='/capacity/studios')return ok({...config.params,endTime:'08:30',studios:capacityMode==='empty'?[]:[{studioId:id(9002),name:'Studio Fixture',capacity:8,used:capacityMode==='over'?9:8,remaining:0,isFull:true}]})
      if(config.url==='/instruments')return ok([{id:id(9001),name:'Piano Fixture',isActive:true}])
      throw Error('Unexpected GET fixture')
    }finally{active--}
  }
  let reader=createDashboardReader()
  const [a,b]=await Promise.all([reader.day(date),reader.day(date)])
  assert.equal(a.slots.length,3);assert.equal(a.students,2);assert.equal(a.complete,true);assert.equal(a.rows.length,4);assert.ok(a.rows.some(row=>row.rowType==='empty'));assert.ok(a.rows.some(row=>row.locationType==='visit'));assert.equal(b.students,2)
  assert.equal(calls.filter(c=>c.url==='/schedules').length,1);assert.equal(calls.filter(c=>c.url.startsWith('/schedules/')).length,3);assert.ok(peak<=3)
  await reader.day(date);assert.equal(calls.length,4)
  console.log('PASS unique slots/students, shared sessions, repeated student, canceled session/enrollment, empty slot, Visit, dedup/cache and concurrency three')
  reader.clear();failedId=id(2)
  const partial=await reader.day(date);assert.equal(partial.students,null);assert.equal(partial.failed,1);assert.equal(partial.complete,false)
  failedId=null;const retried=await reader.day(date,{fresh:true});assert.equal(retried.students,2)
  reader.clear();records=Array.from({length:61},(_,n)=>slot(n+1))
  const limited=await reader.day(date);assert.equal(limited.students,null);assert.equal(limited.limited,1);assert.equal(limited.details.length,DASHBOARD_DETAIL_LIMIT)
  console.log('PASS partial-detail failure/retry and 61 slots never presented as an exact partial student total')
  reader.clear()
  records=[slot(10,{startsAt:'2027-02-01T08:00:00+08:00',endsAt:'2027-02-01T09:00:00+08:00',recurringScheduleId:id(999)}),slot(11,{startsAt:'2027-02-08T08:00:00+08:00',endsAt:'2027-02-08T09:00:00+08:00',recurringScheduleId:id(999)}),slot(12,{status:'DIBATALKAN',startsAt:'2027-02-15T08:00:00+08:00',endsAt:'2027-02-15T09:00:00+08:00'})]
  const future=await getUpcomingDashboardSchedules(date);assert.equal(future.length,2);assert.equal(calls.at(-1).params.to,undefined);assert.equal(calls.at(-1).params.from,'2026-12-16T00:00:00+08:00')
  const before=calls.length;await reader.metadata(u.dashboardMonthRange('2027-02'));assert.equal(calls.length,before+1)
  console.log('PASS all concrete future recurring sessions without seven-day cutoff/expansion; calendar uses metadata only')
  for(const zone of ['UTC','Asia/Jakarta','America/Los_Angeles']){process.env.TZ=zone;assert.equal(d.scheduleDate('2026-12-15T16:15:00Z'),'2026-12-16');assert.equal(u.currentDashboardInterval('2026-12-15T16:15:00Z'),'00:00');assert.equal(u.currentDashboardInterval('2026-12-15T15:59:00Z'),'23:30');assert.equal(u.dashboardMonthRange('2027-02').to,'2027-02-28T23:59:59.999+08:00');assert.equal(u.shiftDashboardMonth('2026-12',1),'2027-01')}
  console.log('PASS WITA day/month/year boundaries and current 30-minute interval across device timezones')
  const notifications=await getDashboardNotifications('PENGINGAT',date);assert.equal(notifications.items.length,100);assert.equal(notifications.total,129);assert.equal(notifications.summary.GAGAL,4);assert.equal(notifications.truncated,true);assert.ok(notifications.items.some(row=>row.status==='Diproses'));assert.ok(!JSON.stringify(notifications).includes('NOT_RETAINED'))
  const ready=data=>({status:'success',data})
  const unavailable={status:'error',data:null}
  const cap=await reader.capacity(date,'08:00')
  const urgent=u.dashboardUrgentItems([ready(notifications),ready(notifications),ready(notifications)],ready(cap),date)
  assert.equal(urgent.length,4);assert.ok(urgent.find(item=>item.id.startsWith('capacity')).to.includes(id(9002)));assert.equal(u.dashboardCapacityRows(cap)[0].status,'Penuh')
  const noFailures={...notifications,summary:{TERJADWAL:129,DIPROSES:2,TERKIRIM:0,GAGAL:0}}
  assert.equal(u.dashboardUrgentItems([ready(noFailures),unavailable,ready(noFailures)],unavailable,date).length,0)
  capacityMode='over';assert.equal(u.dashboardCapacityRows(await reader.capacity(date,'08:00',{fresh:true}))[0].status,'Melebihi kapasitas')
  capacityMode='empty';assert.equal((await reader.capacity(date,'08:00',{fresh:true})).studios.length,0)
  notificationMode='empty';assert.equal((await getDashboardNotifications('KONFIRMASI',date)).total,0)
  console.log('PASS >100 notification summary, all four delivery statuses, recipients, sanitized DTO, physical full/over/empty and UUID urgent links; waiting is not failure')
  reader.clear();held=true;releases=[]
  const first=new AbortController(),second=new AbortController()
  const p1=reader.metadata(u.dashboardMonthRange('2027-02'),{signal:first.signal}).catch(e=>e.code)
  const p2=reader.metadata(u.dashboardMonthRange('2027-02'),{signal:second.signal})
  await new Promise(r=>setTimeout(r,15));first.abort();assert.equal(await p1,'ERR_CANCELED');held=false;releases.splice(0).forEach(release=>release());await p2
  reader.clear();held=true
  const canceled=new AbortController();const pending=reader.instruments({signal:canceled.signal}).catch(e=>e.code)
  await new Promise(r=>setTimeout(r,15));canceled.abort();assert.equal(await pending,'ERR_CANCELED');held=false;releases.splice(0).forEach(release=>release());reader.clear()
  assert.ok(calls.every(call=>!call.url.includes('/process')&&!call.url.includes('/retry')))
  console.log('PASS consumer-isolated cancellation, bounded cached GET resources, no mutation/retry/notification processing')
  const originalAdapter=api.defaults.adapter
  const {dashboardApiError}=await vite.ssrLoadModule('/src/services/dashboard.js')
  for(const status of [400,401,403,429,500]){
    api.defaults.adapter=async config=>{throw {config,response:{status,data:{}}}}
    await assert.rejects(getDashboardNotifications('PENGINGAT',date),error=>Boolean(dashboardApiError(error).error))
  }
  api.defaults.adapter=async config=>{throw {config,request:{},code:'ERR_NETWORK'}}
  await assert.rejects(getDashboardNotifications('PENGINGAT',date))
  api.defaults.adapter=async config=>({config,status:200,headers:{},data:{success:true,data:[],meta:{summary:{GAGAL:0}}}})
  await assert.rejects(getDashboardNotifications('PENGINGAT',date),/Ringkasan/)
  api.defaults.adapter=originalAdapter
  reader.clear()
  await reader.instruments()
  const beforeTtl=calls.length,realNow=Date.now,now=Date.now()
  try{Date.now=()=>now+61000;await reader.instruments();assert.equal(calls.length,beforeTtl+1)}
  finally{Date.now=realNow}
  reader.clear()
  console.log('PASS expired-cache refetch; 400/401/403/429/5xx/network and malformed summary reject without zero or dummy fallback')
} finally { await vite.close() }
