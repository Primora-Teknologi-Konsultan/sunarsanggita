import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p=await browserPage(),ev=x=>p.evaluate(x),until=x=>p.until('Boolean('+x+')')
const click=s=>ev('document.querySelector('+JSON.stringify(s)+').click()')
const fill=(s,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(s)+');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(v)+');e.dispatchEvent(new Event("input",{bubbles:true}))})()')
const choose=async(s,v)=>{await click(s);await until('document.querySelector("[role=option]")');await ev('[...document.querySelectorAll("[role=option]")].find(e=>e.dataset.value==='+JSON.stringify(v)+').click()');await until('!document.querySelector("[role=option]")')}
const key=async(name,code)=>{await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:name,code:name,windowsVirtualKeyCode:code});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:name,code:name,windowsVirtualKeyCode:code})}
const set=x=>ev('Object.assign(window.reminderFixture,'+x+')')
const refresh=async()=>{await click('#reminder-refresh');await until('document.querySelector(".reminder-table")')}
try {
 await p.send('Page.navigate',{url:'http://localhost:5173/login'});await until('document.querySelector("#username")')
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
 await p.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
 await ev(`(async()=>{
 const {api}=await import('/src/services/api.js'),{scheduleDate,shiftScheduleDate}=await import('/src/utils/scheduleDates.js')
 const id=n=>'ba000000-0000-4000-8000-'+String(n).padStart(12,'0'),today=scheduleDate(),lesson=shiftScheduleDate(today,5)
 const teacher={id:id(900),user:{id:id(901),name:'Pengajar Fixture',isActive:true},teacherCode:'PGJ-FIXTURE',whatsapp:'6281200000001',isActive:true,instruments:[],studios:[]}
 const a=window.reminderFixture={api,original:api.defaults.adapter,originalBase:api.defaults.baseURL,today,lesson,shiftScheduleDate,mode:'normal',fail:false,holdFrom:'',holdSearch:'',calls:[],releases:[],active:0,peak:0,start:0}
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
  a.calls.push({url:config.url,method:config.method,params:config.params})
  if(config.method!=='get'&&config.url!=='/auth/login')throw Error('Mutation blocked')
  const ok=(data,meta)=>({config,status:200,headers:{},data:{success:true,data,...(meta?{meta}:{})}})
  if(config.url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:{id:id(999),role:'ADMIN'}})
  if(config.url==='/auth/me')return ok({id:id(999),name:'Admin Fixture',role:'ADMIN',isActive:true})
  a.active++;a.peak=Math.max(a.peak,a.active)
  try {
   if(config.url==='/teachers'){if(a.mode==='names-error')throw {config,response:{status:500,data:{}}};return ok([teacher])}
   if(config.url==='/instruments'||config.url==='/schedules')return ok([])
   if(config.url==='/capacity/studios'){const start=config.params.startTime.split(':').map(Number),end=(start[0]*60+start[1]+30)%1440;return ok({date:config.params.date,startTime:config.params.startTime,endTime:String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0'),studios:[]})}
   if(config.url!=='/notifications')throw Error('Unexpected endpoint')
   const {type,status,recipient,search,from,to}=config.params
   if(type!=='PENGINGAT')return ok([],{summary:{TERJADWAL:0,DIPROSES:0,TERKIRIM:0,GAGAL:0}})
   if(a.holdFrom===from&&a.holdFrom||a.holdSearch===search&&a.holdSearch)await new Promise((resolve,reject)=>{a.releases.push(resolve);if(config.signal?.aborted)reject({code:'ERR_CANCELED'});config.signal?.addEventListener('abort',()=>reject({code:'ERR_CANCELED'}),{once:true})})
   if(a.fail)throw a.mode==='network'?{config,request:{},code:'ERR_NETWORK'}:{config,response:{status:500,data:{}}}
   let rows=Array.from({length:a.mode==='large'?216:15},(_,n)=>{
    const state=a.mode==='large'?(n<210?'TERJADWAL':n<212?'DIPROSES':n<215?'TERKIRIM':'GAGAL'):['TERJADWAL','DIPROSES','TERKIRIM','GAGAL'][n%4]
    return {id:id(n+1),scheduleId:id(700),type:'PENGINGAT',status:state,recipient:['WALI','SISWA','PENGAJAR'][n%3],channel:['IN_APP','WHATSAPP','EMAIL'][n%3],scheduledAt:today+'T08:13:17+08:00',createdAt:today+'T00:00:00+08:00',sentAt:state==='TERKIRIM'?today+'T08:14:00+08:00':null,reminderOffsetHours:[2,4,6,12,24][n%5],
      schedule:{id:id(700),teacherId:teacher.id,teacher:{id:teacher.id,teacherCode:teacher.teacherCode},startsAt:lesson+'T10:00:00+08:00',endsAt:lesson+'T11:00:00+08:00',status:n===0?'DIBATALKAN':'DIBUKA',locationType:n===1?'VISIT':'STUDIO',visitAddress:'Alamat Visit Fixture',instrument:{name:'Piano'},studio:{name:'Studio Fixture'}},
      enrollment:{confirmationStatus:'MENUNGGU',student:{name:'Siswa Fixture '+n,guardian:{name:'Wali Fixture'}}},message:'NOT_RETAINED',targetPhone:'NOT_RETAINED'}
   })
   if(a.mode==='old-failure')rows.unshift({...rows[0],id:id(9999),status:'GAGAL',scheduledAt:shiftScheduleDate(today,-14)+'T08:00:00+08:00',enrollment:{student:{name:'Siswa Gagal Lama'}}})
   if(a.mode==='empty')rows=[]
   if(search)rows=rows.filter(row=>row.enrollment.student.name.toLowerCase().includes(search.toLowerCase()))
   if(recipient)rows=rows.filter(row=>row.recipient===recipient)
   if(from)rows=rows.filter(row=>Date.parse(row.scheduledAt)>=Date.parse(from))
   if(to)rows=rows.filter(row=>Date.parse(row.scheduledAt)<=Date.parse(to))
   const summary=Object.fromEntries(['TERJADWAL','DIPROSES','TERKIRIM','GAGAL'].map(state=>[state,rows.filter(row=>row.status===state).length]))
   if(status)rows=rows.filter(row=>row.status===status)
   return ok(rows.slice(0,100),{summary})
  }finally{a.active--}
 }
 })()`)
 await fill('#username','fixture');await fill('#password','fixture');await click('button[type=submit]');await until('location.pathname==="/admin/dashboard"');await until('document.querySelectorAll(".admin-stat strong").length===3&&!document.querySelector(".dashboard-request-state")&&window.reminderFixture.active===0')
 await set('{mode:"old-failure"}')
 const failedLink = '.urgent-list a[href="/admin/pengingat?status=Gagal"]'
 if (!await ev('Boolean(document.querySelector('+JSON.stringify(failedLink)+'))')) await click('.urgent-expand')
 await ev('window.reminderFixture.start=window.reminderFixture.calls.length')
 await click(failedLink)
 await until('document.querySelector(".reminder-table")?.textContent.includes("Siswa Gagal Lama")')
 assert.equal(await ev('document.querySelectorAll(".reminder-table tbody tr").length'),4)
 assert.ok(await ev('document.querySelector("#reminder-period").textContent.includes("Semua Periode")'))
 assert.ok(await ev('window.reminderFixture.calls.some(c=>c.params?.status==="GAGAL"&&!c.params.from&&!c.params.to)'))
 await refresh()
 assert.ok(await ev('document.querySelector(".reminder-table").textContent.includes("Siswa Gagal Lama")'))
 await set('{mode:"normal"}')
 await choose('#reminder-status','');await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 15 pengingat")')
 assert.ok(await ev('document.querySelector("#reminder-period").textContent.includes("7 Hari ke Depan")'))
 assert.ok(await ev('window.reminderFixture.calls.some(c=>c.params?.type==="PENGINGAT"&&c.params.from===window.reminderFixture.today+"T00:00:00+08:00"&&c.params.to===window.reminderFixture.shiftScheduleDate(window.reminderFixture.today,6)+"T23:59:59.999+08:00")'))
 assert.equal(await ev('document.querySelectorAll(".reminder-table thead th").length'),5)
 assert.deepEqual(await ev('[...document.querySelector(".reminder-table tbody tr").children].map(e=>e.querySelector(".mobile-record-label")?.textContent)'),['Siswa','Penerima','Jadwal Les','Waktu Pengingat','Pengiriman'])
 for(const text of ['Wali Fixture','Pengajar Fixture','Kanal: Internal','Kanal: WhatsApp','Kanal: Email','Status sesi: Dibatalkan','WITA'])assert.ok(await ev('document.querySelector(".reminder-table").textContent.includes('+JSON.stringify(text)+')'),text)
 assert.ok(await ev('document.querySelector(".reminder-table time").getAttribute("datetime")===window.reminderFixture.lesson+"T10:00:00+08:00"'))
 assert.ok(await ev('[...document.querySelectorAll(".reminder-table time")].some(e=>e.dateTime===window.reminderFixture.today+"T08:13:17+08:00")'))
 assert.ok(await ev('!document.querySelector(".reminder-page").textContent.includes("H-1")&&!document.querySelector(".reminder-page").textContent.includes("simulasi")'))
 await click('.confirmation-footer button[aria-label="Next, halaman berikutnya"]');await until('document.querySelector(".confirmation-footer").textContent.includes("11–15")')
 await fill('#reminder-search','Siswa Fixture 7');await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 1 pengingat")')
 await fill('#reminder-search','');await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 15 pengingat")')
 await choose('#reminder-period','today');await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 15 pengingat")')
 assert.ok(await ev('window.reminderFixture.calls.some(c=>c.params?.from===window.reminderFixture.today+"T00:00:00+08:00"&&c.params.to===window.reminderFixture.today+"T23:59:59.999+08:00")'))
 await choose('#reminder-period','tomorrow');await until('document.querySelector(".confirmation-empty")')
 assert.equal(await ev('document.querySelector(".confirmation-sent strong").textContent'),'0')
 await choose('#reminder-period','');await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 15 pengingat")')
 console.log('PASS mock Login, legacy failed-status link, API names/channels, five columns, actual backend timestamp (not H-1), search/pagination and reminder-time periods')

 await set('{mode:"large"}');await refresh();await until('document.querySelector(".confirmation-state")?.textContent.includes("100 dari 216")')
 assert.equal(await ev('document.querySelector(".confirmation-scheduled strong").textContent'),'212')
 await click('.confirmation-footer button[aria-label="Halaman 10"]');await until('document.querySelector(".confirmation-footer").textContent.includes("91–100")')
 assert.ok(await ev('document.querySelector(".confirmation-footer button[aria-label=\\"Next, halaman berikutnya\\"]").disabled'))
 await choose('#reminder-status','TERKIRIM');await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 3 pengingat")')
 assert.equal(await ev('document.querySelector(".confirmation-scheduled strong").textContent'),'212')
 await choose('#reminder-status','')
 await choose('#reminder-recipient','WALI');await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 72 pengingat")')
 assert.ok(await ev('[...document.querySelectorAll(".reminder-table tbody tr")].every(e=>e.children[1].querySelector(".confirmation-secondary").textContent==="Wali Fixture")'))
 await choose('#reminder-recipient','')
 await set('{mode:"normal",fail:true}');await click('#reminder-refresh');await until('document.querySelector(".data-load-error")')
 assert.equal(await ev('document.querySelector(".confirmation-sent strong").textContent'),'—')
 await set('{fail:false}');await click('.data-load-error button');await until('document.querySelector(".reminder-table")')
 await set('{mode:"network",fail:true}');await click('#reminder-refresh');await until('document.querySelector(".data-load-error")?.textContent.includes("koneksi")')
 await set('{mode:"normal",fail:false}');await click('.data-load-error button');await until('document.querySelector(".reminder-table")')
 await set('{mode:"names-error"}');await refresh();await until('document.querySelector(".confirmation-state")?.textContent.includes("nama pengajar")')
 await set('{mode:"normal"}');await refresh()
 console.log('PASS >100 summary, loaded-row pagination boundary, all-status counters under status/recipient filters, network/server errors, retry and optional names')

 await set('{holdFrom:window.reminderFixture.today+"T00:00:00+08:00"}');await choose('#reminder-period','today');await until('window.reminderFixture.releases.length>0')
 await choose('#reminder-period','tomorrow');await until('document.querySelector(".confirmation-empty")')
 await set('{holdFrom:""}');await ev('window.reminderFixture.releases.splice(0).forEach(resolve=>resolve())')
 assert.equal(await ev('document.querySelector(".confirmation-sent strong").textContent'),'0')
 await choose('#reminder-period','')
 await set('{holdSearch:"Siswa"}');await fill('#reminder-search','Siswa');await until('window.reminderFixture.releases.length>0')
 await fill('#reminder-search','tidak ada');await until('document.querySelector(".confirmation-empty")')
 await set('{holdSearch:""}');await ev('window.reminderFixture.releases.splice(0).forEach(resolve=>resolve())')
 assert.equal(await ev('document.querySelector(".confirmation-sent strong").textContent'),'0')
 await fill('#reminder-search','');await until('document.querySelector(".reminder-table")')
 await choose('#reminder-period','custom')
 for(const selector of ['#reminder-first','#reminder-last']){
  await click(selector);await until('document.querySelector(".app-calendar-popup")')
  await ev('[...document.querySelectorAll(".app-calendar-popup [data-date]")].find(el=>el.dataset.date===window.reminderFixture.today).click()')
  await until('!document.querySelector(".app-calendar-popup")')
 }
 await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 15 pengingat")')
 await choose('#reminder-period','');await until('!document.querySelector("#reminder-first")&&!document.querySelector("#reminder-last")')
 await ev('document.querySelector("#reminder-search").focus()');await key('Tab',9);assert.ok(await ev('document.activeElement.matches(":focus-visible")'))
 await ev('document.querySelector("#reminder-status").focus()');await key('ArrowDown',40);await until('document.querySelector("[role=option]")');await key('Escape',27);await until('!document.querySelector("[role=option]")');await until('document.activeElement.id==="reminder-status"')
 const ax=await p.send('Accessibility.getFullAXTree');assert.ok(ax.nodes.some(n=>!n.ignored&&n.role?.value==='heading'&&n.name?.value==='Pengingat'))
 for(const width of [320,390,768,1024,1440]){
  await p.send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await ev('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
  assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'),'No overflow '+width)
  assert.ok(await ev('[...document.querySelectorAll(".reminder-toolbar .app-control")].every(e=>e.getBoundingClientRect().height<100)'),'Compact controls '+width)
  if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-reminders-'+width+'.png',Buffer.from(shot.data,'base64'))}
 }
 assert.ok(await ev('window.reminderFixture.calls.slice(window.reminderFixture.start).filter(c=>c.url==="/notifications").every(c=>c.params.type==="PENGINGAT")'))
 assert.ok(await ev('window.reminderFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login")'))
 assert.ok(await ev('window.reminderFixture.peak<=3'))
 console.log('PASS stale responses/cancellation, custom WITA dates, hidden date fields removed, keyboard/AX, 320–1440px and GET-only reminder scope')
}finally{
 await p.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Jakarta'}).catch(()=>{})
 await ev('if(window.reminderFixture){window.reminderFixture.api.defaults.adapter=window.reminderFixture.original;window.reminderFixture.api.defaults.baseURL=window.reminderFixture.originalBase;delete window.reminderFixture}').catch(()=>{})
 p.close()
}
