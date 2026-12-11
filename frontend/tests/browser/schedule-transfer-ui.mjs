import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p=await browserPage(),ev=x=>p.evaluate(x),until=x=>p.until('Boolean('+x+')')
const click=s=>ev('document.querySelector('+JSON.stringify(s)+').click()')
const fill=(s,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(s)+');Object.getOwnPropertyDescriptor(e.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(v)+');e.dispatchEvent(new Event("input",{bubbles:true}))})()')
const choose=async(s,v)=>{await click(s);await until('document.querySelector("[role=option]")');await ev('[...document.querySelectorAll("[role=option]")].find(e=>e.dataset.value==='+JSON.stringify(v)+').click()');await until('!document.querySelector("[role=option]")')}
const button=t=>ev('[...document.querySelectorAll(".detail-schedule-dialog button")].find(e=>e.textContent==='+JSON.stringify(t)+').click()')
const target=async()=>{await choose('#new-schedule-transferTargetId',await ev('window.transferFixture.target.id'));await until('document.querySelector(".schedule-transfer-info")')}
try{
 await p.send('Page.navigate',{url:'http://localhost:5173/login'});await until('document.querySelector("#username")')
 await p.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 await ev(`(async()=>{
 const {api}=await import('/src/services/api.js'),id=n=>'b2000000-0000-4000-8000-'+String(n).padStart(12,'0')
 const teacher={id:id(90),user:{name:'Pengajar Tujuan'}},instrument={id:id(91),name:'Piano Fixture',isActive:true},studio={id:id(92),name:'Studio Tujuan'}
 const student=n=>({id:id(200+n),name:'Siswa Fixture '+n,status:'AKTIF',whatsapp:'628120000000'+n,guardian:null,guardianId:null,instruments:[{instrument,isPrimary:true}]})
 const enroll=(n,s)=>({id:id(100+n),studentId:id(200+n),student:student(n),scheduleId:id(s),confirmationStatus:'MENUNGGU',attendanceStatus:'BELUM_DICATAT',type:'REGULER'})
 const slot=n=>({id:id(n),teacherId:teacher.id,teacher,instrumentId:instrument.id,instrument,studioId:studio.id,studio,startsAt:'2042-04-01T'+(n===1?'08':'10')+':00:00+08:00',endsAt:'2042-04-01T'+(n===1?'09':'11')+':00:00+08:00',updatedAt:'2042-01-01T00:00:00+08:00',status:'DIBUKA',locationType:'STUDIO',capacity:3,visitAddress:null,visitNotes:null,recurringScheduleId:id(999),_count:{enrollments:n===1?2:0},enrollments:n===1?[enroll(1,1),enroll(2,1)]:[]})
 const a=window.transferFixture={api,original:api.defaults.adapter,originalBase:api.defaults.baseURL,id,source:slot(1),target:slot(2),calls:[],mode:'success',capacityMode:'success',releases:[],capacityReleases:[]}
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
 a.calls.push({url:config.url,method:config.method,params:config.params,payload:config.data?JSON.parse(config.data):null})
 const ok=data=>({config,status:200,headers:{},data:{success:true,data}})
 if(config.url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:{id:id(800),role:'ADMIN'}})
 if(config.url==='/auth/me')return ok({id:id(800),name:'Admin Fixture',role:'ADMIN',isActive:true})
 if(['/teachers','/instruments','/studios'].includes(config.url))return ok([])
 if(config.url==='/schedules')return ok([a.source,a.target].filter(s=>Date.parse(s.startsAt)>=Date.parse(config.params.from)&&Date.parse(s.startsAt)<=Date.parse(config.params.to)))
 if(config.url.endsWith('/history'))return ok([])
 if(config.url==='/capacity/studios'){
 if(a.capacityMode==='hold')await new Promise(resolve=>a.capacityReleases.push(resolve))
 if(a.capacityMode==='error')throw {config,response:{status:500,data:{message:'Kapasitas belum tersedia'}}}
 const remaining=a.capacityMode==='full'?0:3
 return ok({...config.params,endTime:'10:30',studios:[{studioId:studio.id,name:studio.name,capacity:8,used:8-remaining,remaining,isFull:remaining===0}]})
 }
 if(config.url==='/schedules/'+a.source.id)return ok(a.source)
 if(config.url==='/schedules/'+a.target.id)return ok(a.target)
 if(config.url.startsWith('/students/'))return ok(student(Number(config.url.slice(-1))))
 if(config.url.startsWith('/enrollments/')&&config.method==='get')return ok(a.source.enrollments.find(e=>config.url.endsWith(e.id)))
 if(config.url.endsWith('/transfer')&&config.method==='post'){
 if(a.mode==='hold')await new Promise(resolve=>a.releases.push(resolve))
 if(a.mode==='timeout')throw {config,code:'ECONNABORTED',request:{}}
 if(a.mode==='409')throw {config,response:{status:409,data:{message:'Siswa bentrok dengan jadwal lain'}}}
 const source=a.source.enrollments.find(e=>config.url.includes(e.id));source.confirmationStatus='DIBATALKAN'
 const added={...source,id:id(500+a.target.enrollments.length),scheduleId:a.target.id,confirmationStatus:'MENUNGGU'}
 a.target.enrollments.push(added);a.source._count.enrollments--;a.target._count.enrollments++
 return ok({sourceEnrollmentId:source.id,sourceScheduleId:a.source.id,targetScheduleId:a.target.id,enrollment:added})
 }
 throw Error('Forbidden fixture endpoint '+config.url)
 }
 })()`)
 await fill('#username','fixture');await fill('#password','fixture');await click('button[type=submit]');await until('location.pathname==="/admin/dashboard"')
 await ev('history.pushState({},"","/admin/jadwal-les?date=2042-04-01");dispatchEvent(new PopStateEvent("popstate"))')
 await until('document.querySelector(".lesson-row-actions")')
 // Date picker and weekday tabs must represent the same concrete WITA date.
 await ev('history.pushState({},"","/admin/jadwal-les?date=2026-12-18");dispatchEvent(new PopStateEvent("popstate"))')
 await until('document.querySelector("#schedule-period-date")?.value==="2026-12-18"')
 const day=async label=>{await ev('[...document.querySelectorAll(".lesson-weekdays button")].find(b=>b.textContent==='+JSON.stringify(label)+').click()')}
 await day('Rabu');await until('document.querySelector("#schedule-period-date").value==="2026-12-16"')
 assert.equal(await ev('document.querySelector(".lesson-weekdays [aria-pressed=true]").textContent'),'Rabu')
 await day('Kamis');await until('document.querySelector("#schedule-period-date").value==="2026-12-17"')
 assert.equal(await ev('document.querySelector(".lesson-weekdays [aria-pressed=true]").textContent'),'Kamis')
 await click('#schedule-period-date');await until('document.querySelector(".app-calendar-popup")');await click('.app-calendar-popup [data-date="2026-12-18"]');await until('!document.querySelector(".app-calendar-popup")')
 assert.equal(await ev('document.querySelector(".lesson-weekdays [aria-pressed=true]").textContent'),'Jumat')
 await click('button[aria-label="Minggu sebelumnya"]');await until('document.querySelector("#schedule-period-date").value==="2026-12-11"')
 await click('button[aria-label="Minggu berikutnya"]');await until('document.querySelector("#schedule-period-date").value==="2026-12-18"')
 await day('Rabu');await until('document.querySelector("#schedule-period-date").value==="2026-12-16"')
 assert.ok(await ev('window.transferFixture.calls.some(c=>c.url==="/schedules"&&c.params.from==="2026-12-14T00:00:00+08:00"&&c.params.to==="2026-12-20T23:59:59.999+08:00")'));assert.ok(await ev('document.querySelector(".schedule-api-scope").textContent.includes("14")&&document.querySelector(".schedule-api-scope").textContent.includes("20")'))
 await ev('history.pushState({},"","/admin/jadwal-les?date=2042-04-01");dispatchEvent(new PopStateEvent("popstate"))')
 await until('document.querySelector(".lesson-row-actions")');await click('.lesson-row-actions button[aria-label^="Lihat Detail"]');await until('document.querySelector("#session-students-title")')
 await button('Pindahkan Siswa');await until('document.querySelector("#new-schedule-transferTargetId")&&!document.querySelector("#new-schedule-transferTargetId").disabled')
 assert.equal(await ev('document.activeElement.id'),'transfer-student-title')
 await target();await fill('#transfer-reason','Penyesuaian jadwal siswa')
 assert.ok(await ev('document.querySelector(".schedule-transfer-info").textContent.includes("10:00")'))
 const ax=await p.send('Accessibility.getFullAXTree');assert.ok(ax.nodes.some(n=>!n.ignored&&n.name?.value==='Sesi Tujuan'&&n.role?.value==='combobox'))
 await p.send('Page.bringToFront');await ev('document.querySelector("#new-schedule-transferTargetId").focus()')
 for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40})
 await until('document.querySelector("[role=option]")')
 for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
 await until('!document.querySelector("[role=option]")');await until('document.activeElement.id==="new-schedule-transferTargetId"');assert.equal(await ev('document.activeElement.id'),'new-schedule-transferTargetId')
 await ev('document.querySelector("#transfer-reason").focus()')
 for(let i=0;i<8;i++){for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9});assert.ok(await ev('!!document.activeElement.closest("[role=dialog]")'))}
 for(const[width,height]of[[320,568],[390,844],[768,1024],[1440,900]]){await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768});await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector(".detail-schedule-dialog").scrollWidth<=document.querySelector(".detail-schedule-dialog").clientWidth+1'));await ev('document.querySelector("#transfer-student-title").scrollIntoView({block:"start"})');assert.ok(await ev('[...document.querySelectorAll(".schedule-transfer-dates .app-date-control")].every(e=>{const r=e.children[1].getBoundingClientRect(),icon=e.children[0].getBoundingClientRect();return r.left>=icon.right&&r.right<=e.getBoundingClientRect().right})'));if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-transfer-student-'+width+'.png',Buffer.from(shot.data,'base64'))}}
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 await ev('window.transferFixture.capacityMode="hold"');await button('Muat Ulang Pilihan');await until('document.querySelector("#new-schedule-transferTargetId")&&!document.querySelector("#new-schedule-transferTargetId").disabled');await choose('#new-schedule-transferTargetId',await ev('window.transferFixture.target.id'));await until('window.transferFixture.capacityReleases.length>0')
 await choose('#new-schedule-transferTargetId','');await ev('window.transferFixture.capacityMode="success";window.transferFixture.capacityReleases.splice(0).forEach(fn=>fn())');await ev('new Promise(r=>setTimeout(r,100))');assert.equal(await ev('document.querySelector(".schedule-transfer-info")'),null)
 for(const mode of ['full','error']){
 await ev('window.transferFixture.capacityMode='+JSON.stringify(mode));await button('Muat Ulang Pilihan');await until('document.querySelector("#new-schedule-transferTargetId")&&!document.querySelector("#new-schedule-transferTargetId").disabled');await choose('#new-schedule-transferTargetId',await ev('window.transferFixture.target.id'))
 await until(mode==='error'?'document.querySelector(".schedule-transfer-form .data-load-error")':'document.querySelector(".schedule-transfer-info")?.textContent.includes("Studio tujuan penuh")')
 assert.equal(await ev('document.querySelector(".schedule-transfer-form button[type=submit]").disabled'),true)
 }
 await ev('window.transferFixture.capacityMode="success"');await button('Muat Ulang Pilihan');await until('document.querySelector("#new-schedule-transferTargetId")&&!document.querySelector("#new-schedule-transferTargetId").disabled');await target()
 await click('.schedule-transfer-form button[type=submit]');await until('document.querySelector("#transfer-review-title")');assert.equal(await ev('document.activeElement.id'),'transfer-review-title')
 assert.equal(await ev('getComputedStyle(document.querySelector(".schedule-transfer-fields")).display'),'none')
 const reviewAX=await p.send('Accessibility.getFullAXTree');assert.ok(!reviewAX.nodes.some(n=>!n.ignored&&n.role?.value==='combobox'&&n.name?.value==='Sesi Tujuan'))
 assert.equal(await ev('window.transferFixture.calls.filter(c=>c.method==="post"&&c.url.endsWith("/transfer")).length'),0)
 await ev('window.transferFixture.mode="409"');await click('.schedule-transfer-form button[type=submit]');await until('document.querySelector(".schedule-transfer-form [role=alert]")')
 assert.equal(await ev('document.querySelector("#transfer-reason").value'),'Penyesuaian jadwal siswa')
 await ev('window.transferFixture.mode="hold"');await ev('document.querySelector(".schedule-transfer-form form").requestSubmit();document.querySelector(".schedule-transfer-form form").requestSubmit()');await until('window.transferFixture.releases.length===1')
 await click('.schedule-dialog-close');assert.ok(await ev('!!document.querySelector(".detail-schedule-dialog")'))
 await ev('window.transferFixture.mode="success";window.transferFixture.releases.splice(0).forEach(fn=>fn())');await until('!document.querySelector(".schedule-transfer-form")')
 assert.equal(await ev('window.transferFixture.source.enrollments[0].confirmationStatus'),'DIBATALKAN');assert.equal(await ev('window.transferFixture.source.enrollments[1].confirmationStatus'),'MENUNGGU')
 assert.equal(await ev('window.transferFixture.target.enrollments.length'),1)
 assert.ok(await ev('window.transferFixture.calls.some(c=>c.url==="/schedules/"+window.transferFixture.target.id+"/history")'))
 await click('.schedule-dialog-close');await until('!document.querySelector("[role=dialog]")');await until('document.activeElement.id==="schedule-period-date"')
 assert.equal(await ev('[...document.querySelectorAll(".lesson-table tbody tr")].filter(r=>r.textContent.includes("Siswa Fixture 1")).length'),1)
 assert.ok(await ev('[...document.querySelectorAll(".lesson-table tbody tr")].find(r=>r.textContent.includes("Siswa Fixture 1")).textContent.includes("10:00")'))
 assert.ok(await ev('!document.querySelector(".lesson-table").textContent.includes("Konfirmasi: Dibatalkan")'))
 await fill('#lesson-search','Siswa Fixture 1');await until('document.querySelector(".lesson-table-footer").textContent.includes("dari 1 data")')
 await fill('#lesson-search','');await until('document.querySelectorAll(".lesson-table tbody tr").length===2')
 // All inactive participants must leave one empty-session row with no student action.
 await ev('window.transferFixture.source.enrollments[1].confirmationStatus="DIBATALKAN";window.transferFixture.source._count.enrollments=0')
 await ev('[...document.querySelectorAll(".schedule-period-controls button")].find(b=>b.textContent==="Muat Ulang").click()')
 await until('document.querySelector(".lesson-table").textContent.includes("Belum ada peserta aktif")')
 assert.equal(await ev('document.querySelectorAll(".lesson-table tbody tr").length'),2)
 await ev('[...document.querySelectorAll(".lesson-row-actions button")].find(b=>b.getAttribute("aria-label")?.startsWith("Lihat Detail: Belum ada peserta aktif")).click()')
 await until('document.querySelector(".schedule-inactive-participants")')
 assert.equal(await ev('document.querySelector(".schedule-inactive-participants").open'),false)
 assert.ok(await ev('document.querySelector("#session-students-title").parentElement.textContent.includes("0 dari 3")'))
 assert.equal(await ev('[...document.querySelectorAll(".schedule-session-actions button")].find(b=>b.textContent==="Pindahkan Siswa").disabled'),true)
 const historyAX=await p.send('Accessibility.getFullAXTree');assert.ok(!historyAX.nodes.some(n=>!n.ignored&&n.name?.value?.includes("Siswa Fixture 2")))
 await click('.schedule-inactive-participants summary');assert.ok(await ev('document.querySelector(".schedule-inactive-participants").open'))
 assert.ok(await ev('document.querySelector(".schedule-inactive-participants").textContent.includes("Siswa Fixture 1")&&document.querySelector(".schedule-inactive-participants").textContent.includes("Siswa Fixture 2")'))
 await click('.schedule-dialog-close');await until('!document.querySelector("[role=dialog]")')
 await ev('window.transferFixture.source.enrollments[1].confirmationStatus="MENUNGGU";window.transferFixture.source._count.enrollments=1')
 await ev('[...document.querySelectorAll(".schedule-period-controls button")].find(b=>b.textContent==="Muat Ulang").click()')
 await until('document.querySelector(".lesson-table").textContent.includes("Siswa Fixture 2")')
 await ev('[...document.querySelectorAll(".lesson-row-actions button")].find(b=>b.getAttribute("aria-label")?.startsWith("Lihat Detail")&&b.closest("tr").textContent.includes("Siswa Fixture 2")).click()')
 await until('document.querySelector("#session-students-title")');await button('Pindahkan Siswa');await until('document.querySelector("#new-schedule-transferTargetId")&&!document.querySelector("#new-schedule-transferTargetId").disabled');await target();await fill('#transfer-reason','Uji hasil belum pasti')
 await click('.schedule-transfer-form button[type=submit]');await until('document.querySelector("#transfer-review-title")');await ev('window.transferFixture.mode="timeout"');await click('.schedule-transfer-form button[type=submit]');await until('document.querySelector(".schedule-transfer-form").textContent.includes("Penyimpanan ulang dikunci")')
 const count=await ev('window.transferFixture.calls.filter(c=>c.method==="post"&&c.url.endsWith("/transfer")).length')
 await button('Periksa Hasil Pemindahan');await until('document.querySelector(".schedule-transfer-form").textContent.includes("Hasil pemindahan masih belum")')
 assert.equal(await ev('window.transferFixture.calls.filter(c=>c.method==="post"&&c.url.endsWith("/transfer")).length'),count)
 await button('Tutup Form Pemindahan');await button('Pindahkan Siswa');await until('document.querySelector(".schedule-transfer-form").textContent.includes("Penyimpanan ulang dikunci")')
 assert.equal(await ev('document.querySelector(".schedule-transfer-form button[type=submit]")'),null)
 assert.ok(await ev('window.transferFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login"||c.url.endsWith("/transfer"))'))
 console.log('PASS date/tab/picker and week navigation, active-only rows/search/pagination, empty active sessions, collapsed inactive roster/AX and focus fallback; mock Login/navigation, WITA targets, confirmation, capacity full/error/retry, conflict retention, double-submit/close lock, source/target/history refresh, one-student transfer, timeout GET-only inspection and remount lock')
 console.log('PASS combobox Arrow/Escape restoration, modal keyboard trap/return, AX and responsive 320/390/768/1440 without overflow; screenshots TEMP; all mutations mock')
}finally{await p.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Jakarta'}).catch(()=>{});await ev('if(window.transferFixture){window.transferFixture.api.defaults.adapter=window.transferFixture.original;window.transferFixture.api.defaults.baseURL=window.transferFixture.originalBase;delete window.transferFixture}').catch(()=>{});p.close()}
