import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {browserPage} from './cdp.mjs'
const p=await browserPage(),ev=x=>p.evaluate(x),until=x=>p.until('Boolean('+x+')')
const click=s=>ev('document.querySelector('+JSON.stringify(s)+').click()')
const fill=(s,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(s)+');Object.getOwnPropertyDescriptor(e.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(v)+');e.dispatchEvent(new Event("input",{bubbles:true}))})()')
const parentButton=t=>ev('[...document.querySelectorAll(".detail-schedule-dialog .schedule-session-actions button,.detail-schedule-dialog .schedule-detail-footer button")].find(e=>e.textContent==='+JSON.stringify(t)+').click()')
const cancel=async()=>{await parentButton('Batalkan Sesi');await until('document.querySelector(".cancel-schedule-dialog form")')}
const posts=()=>ev('window.cancelFixture.calls.filter(c=>c.method==="patch").length')
try{
 await p.send('Page.navigate',{url:'http://localhost:5173/login'});await until('document.querySelector("#username")')
 await p.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 await ev(`(async()=>{
 const{api}=await import('/src/services/api.js'),id=n=>'b5000000-0000-4000-8000-'+String(n).padStart(12,'0')
 const teacher={id:id(90),user:{name:'Pengajar Fixture'}},instrument={id:id(91),name:'Piano'},studio={id:id(92),name:'Studio Fixture'}
 const slot=n=>({id:id(n),teacherId:teacher.id,teacher,instrumentId:instrument.id,instrument,studioId:studio.id,studio,startsAt:'2044-06-'+(n===1?'01':'08')+'T08:00:00+08:00',endsAt:'2044-06-'+(n===1?'01':'08')+'T09:00:00+08:00',updatedAt:'2044-01-01T00:00:00+08:00',status:'DIBUKA',capacity:3,locationType:'STUDIO',recurringScheduleId:id(999),_count:{enrollments:2},enrollments:[1,2,3].map(x=>({id:id(n*100+x),scheduleId:id(n),studentId:id(400+x),student:{id:id(400+x),name:'Peserta Fixture '+x},confirmationStatus:x===3?'DIBATALKAN':'MENUNGGU'}))})
 const otherStudio={id:id(93),name:'Studio Lain Fixture'}
 const a=window.cancelFixture={slot,otherStudio,api,original:api.defaults.adapter,originalBase:api.defaults.baseURL,id,slots:[slot(1),slot(2)],history:[],mode:'success',calls:[],releases:[],detailError:false}
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
 a.calls.push({url:config.url,method:config.method,params:config.params,payload:config.data&&JSON.parse(config.data)})
 const ok=data=>({config,status:200,headers:{},data:{success:true,data:structuredClone(data)}})
 if(config.url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:{id:id(800),role:'ADMIN'}})
 if(config.url==='/auth/me')return ok({id:id(800),name:'Admin Fixture',role:'ADMIN',isActive:true})
 if(['/teachers','/studios','/instruments'].includes(config.url))return ok([])
 if(config.url==='/schedules')return ok(a.slots.filter(s=>Date.parse(s.startsAt)>=Date.parse(config.params.from)&&Date.parse(s.startsAt)<=Date.parse(config.params.to)))
 if(config.url.endsWith('/history'))return ok(a.history.filter(h=>config.url.includes(h.scheduleId)))
 if(config.url==='/capacity/studios'){
 const start=Date.parse(config.params.date+'T'+config.params.startTime+':00+08:00'),end=start+1800000
 const studios=[studio,otherStudio].map(room=>{
 const used=a.slots.filter(s=>s.studioId===room.id&&s.status!=='DIBATALKAN'&&Date.parse(s.startsAt)<end&&Date.parse(s.endsAt)>start)
   .flatMap(s=>s.enrollments).filter(e=>e.confirmationStatus!=='DIBATALKAN').length
 return {studioId:room.id,name:room.name,capacity:8,used,remaining:8-used,isFull:false}
 })
 return ok({...config.params,endTime:'08:30',studios})
 }
 const participant=a.slots.flatMap(s=>s.enrollments).find(e=>config.url==='/enrollments/'+e.id+'/confirmation')
 if(config.method==='patch'&&participant){
 if(a.mode==='hold')await new Promise(resolve=>a.releases.push(resolve))
 if(a.mode==='409')throw {config,response:{status:409,data:{message:'Data peserta berubah'}}}
 const payload=JSON.parse(config.data)
 if(Object.keys(payload).join(',')!=='confirmationStatus'||!['MENUNGGU','DIKONFIRMASI','DIBATALKAN'].includes(payload.confirmationStatus))throw Error('Invalid confirmation payload')
 participant.confirmationStatus=payload.confirmationStatus
 return ok(participant)
 }
 const row=a.slots.find(s=>config.url==='/schedules/'+s.id)
 if(config.method==='get'&&row){if(a.detailError)throw {config,response:{status:500,data:{}}};return ok(row)}
 if(config.method==='patch'&&row){
 if(a.mode==='hold')await new Promise(resolve=>a.releases.push(resolve))
 if(a.mode==='timeout')throw {config,code:'ECONNABORTED',request:{}}
 if(a.mode==='409')throw {config,response:{status:409,data:{message:'Data sesi berubah'}}}
 const payload=JSON.parse(config.data);if(Object.keys(payload).sort().join(',')!=='reason,status'||payload.status!=='DIBATALKAN')throw Error('Unsupported mutation')
 row.status='DIBATALKAN';row.updatedAt='2044-01-01T00:01:00+08:00'
 a.history.push({id:id(700),scheduleId:row.id,action:'DIBATALKAN',reason:payload.reason,createdAt:row.updatedAt,actor:{name:'Admin Fixture'}})
 return ok(row)
 }
 throw Error('Forbidden mock endpoint '+config.method+' '+config.url)
 }
 })()`)
 await fill('#username','fixture');await fill('#password','fixture');await click('button[type=submit]');await until('location.pathname==="/admin/dashboard"')
 await ev('history.pushState({},"","/admin/jadwal-les?date=2044-06-01");dispatchEvent(new PopStateEvent("popstate"))')
 await until('document.querySelector(".lesson-row-actions")');assert.equal(await ev('document.querySelectorAll(".lesson-table tbody tr").length'),2)
 await click('.lesson-row-actions button[aria-label^="Lihat Detail"]');await until('document.querySelector("#session-students-title")')
 assert.equal(await ev('[...document.querySelectorAll(".detail-schedule-dialog button")].find(b=>b.textContent==="Batalkan Siswa")||null'),null)
 assert.equal(await ev('document.querySelector("#individual-cancellation-note")'),null)
 assert.ok(await ev('!["Nama Siswa","Status Pendaftaran","Konfirmasi Siswa","Kapasitas Kelas"].some(label=>[...document.querySelectorAll(".schedule-detail-list dt")].some(e=>e.textContent===label))'))
 assert.ok(await ev('["Jenis Jadwal","Instrumen","Pengajar","Tanggal","Jam","Durasi","Studio/Lokasi","Status Jadwal"].every(label=>[...document.querySelectorAll(".schedule-detail-list dt")].some(e=>e.textContent===label))'))
 assert.ok(await ev('[...document.querySelectorAll(".schedule-session-actions button")].every(e=>e.closest(".schedule-session-roster"))'))
 assert.equal(await ev('document.querySelectorAll(".schedule-roster-capacity").length'),1)
 assert.equal(await ev('document.querySelector(".schedule-detail-footer [data-variant=destructive]").textContent'),'Batalkan Sesi')
 assert.ok(await ev('(()=>{const a=getComputedStyle(document.querySelector(".schedule-session-actions button")),b=getComputedStyle(document.querySelector(".schedule-detail-footer [data-variant=destructive]"));return b.backgroundColor==="rgb(180, 35, 54)"&&a.borderRadius===b.borderRadius&&a.padding===b.padding&&a.minHeight===b.minHeight})()'))
 await until('document.querySelector(".schedule-api-history")?.getAttribute("aria-busy")==="false"')
 assert.equal(await ev('document.querySelector(".schedule-api-history").open'),false)
 assert.equal(await ev('document.querySelector(".schedule-inactive-participants").open'),false)
 const beforeHistoryAX=await p.send('Accessibility.getFullAXTree');assert.ok(!beforeHistoryAX.nodes.some(n=>!n.ignored&&n.name?.value?.includes("Peserta Fixture 3")))
 await p.send('Page.bringToFront');await ev('document.querySelector(".schedule-api-history summary").focus()')
 for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})})
 await until('document.querySelector(".schedule-api-history").open')
 for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})})
 await until('!document.querySelector(".schedule-api-history").open')
 await ev('document.querySelector(".schedule-inactive-participants summary").focus()')
 for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})})
 await until('document.querySelector(".schedule-inactive-participants").open')
 const afterHistoryAX=await p.send('Accessibility.getFullAXTree');assert.ok(afterHistoryAX.nodes.some(n=>!n.ignored&&n.name?.value==='Peserta Fixture 3'))
 for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})})
 await until('!document.querySelector(".schedule-inactive-participants").open')
 for(const [width,height] of [[320,568],[390,844],[768,1024],[1440,900]]) {
  await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768})
  await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector(".detail-schedule-dialog").scrollWidth<=document.querySelector(".detail-schedule-dialog").clientWidth+1'))
  await ev('document.querySelector(".detail-schedule-dialog").scrollTop=0')
  if([320,1440].includes(width)) { const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-detail-refined-'+width+'.png',Buffer.from(shot.data,'base64')) }
  await ev('document.querySelector("#session-students-title").scrollIntoView({block:"start"})')
  if([320,1440].includes(width)) { const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-detail-participants-'+width+'.png',Buffer.from(shot.data,'base64')) }
  await ev('(()=>{const modal=document.querySelector(".detail-schedule-dialog");modal.scrollTop=modal.scrollHeight})()')
  assert.ok(await ev('[...document.querySelectorAll(".schedule-detail-footer button")].every(b=>{const r=b.getBoundingClientRect(),d=document.querySelector(".detail-schedule-dialog").getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom+1})'))
  if([320,1440].includes(width)) { const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-detail-footer-'+width+'.png',Buffer.from(shot.data,'base64')) }
 }
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 await ev('document.querySelector(".detail-schedule-dialog").scrollTop=0')
 await cancel();await until('document.activeElement.id==="cancel-session-reason"')
 assert.ok(await ev('document.querySelector(".cancel-schedule-dialog").textContent.includes("Hanya pertemuan ini")'))
 assert.equal(await ev('document.querySelector(".cancel-schedule-dialog ul").children.length'),2)
 assert.ok(await ev('!document.querySelector(".cancel-schedule-dialog ul").textContent.includes("Peserta Fixture 3")'))
 await click('.cancel-schedule-dialog button[type=submit]');await until('document.querySelector("#cancel-session-error")')
 assert.equal(await posts(),0)
 await fill('#cancel-session-reason','ab');await click('.cancel-schedule-dialog button[type=submit]');assert.equal(await posts(),0)
 await fill('#cancel-session-reason','Jadwal libur bersama')
 await p.send('Page.bringToFront');await ev('document.querySelector("#cancel-session-reason").focus()')
 for(let i=0;i<10;i++){for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9});assert.ok(await ev('!!document.activeElement.closest(".cancel-schedule-dialog")'))}
 const ax=await p.send('Accessibility.getFullAXTree');assert.ok(ax.nodes.some(n=>!n.ignored&&n.name?.value==='Batalkan Seluruh Sesi?'&&n.role?.value==='dialog'))
 for(const[width,height]of[[320,568],[390,844],[768,1024],[1440,900]]){await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768});await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector(".cancel-schedule-dialog").scrollWidth<=document.querySelector(".cancel-schedule-dialog").clientWidth+1'));if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-cancel-session-'+width+'.png',Buffer.from(shot.data,'base64'))}}
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
 await until('!document.querySelector(".cancel-schedule-dialog")');assert.ok(await ev('!!document.querySelector(".detail-schedule-dialog")'));await until('document.activeElement.textContent==="Batalkan Sesi"');assert.equal(await posts(),0)
 await cancel();await fill('#cancel-session-reason','Jadwal libur bersama')
 await ev('window.cancelFixture.slots[0].updatedAt="2044-01-01T00:00:01+08:00"')
 await click('.cancel-schedule-dialog button[type=submit]');await until('document.querySelector("#cancel-session-error")?.textContent.includes("berubah")');assert.equal(await posts(),0)
 await ev('[...document.querySelectorAll(".cancel-schedule-dialog button")].find(b=>b.textContent==="Muat Ulang Sesi").click()');await until('document.querySelector("#cancel-session-reason")&&!document.querySelector("#cancel-session-reason").disabled')
 await ev('window.cancelFixture.mode="409"');await click('.cancel-schedule-dialog button[type=submit]');await until('document.querySelector("#cancel-session-error")')
 assert.equal(await ev('document.querySelector("#cancel-session-reason").value'),'Jadwal libur bersama')
 await ev('window.cancelFixture.mode="hold"');const before=await posts()
 await ev('document.querySelector(".cancel-schedule-dialog form").requestSubmit();document.querySelector(".cancel-schedule-dialog form").requestSubmit()');await until('window.cancelFixture.releases.length===1')
 await click('.cancel-schedule-dialog .schedule-dialog-close');assert.ok(await ev('!!document.querySelector(".cancel-schedule-dialog")'))
 await ev('window.cancelFixture.mode="success";window.cancelFixture.releases.splice(0).forEach(fn=>fn())')
 await until('!document.querySelector(".cancel-schedule-dialog")');await until('document.querySelector("#session-students-title").parentElement.textContent.includes("Tidak ada peserta aktif")')
 assert.equal(await posts(),before+1)
 assert.equal(await ev('window.cancelFixture.slots[0].enrollments.filter(e=>e.confirmationStatus!=="DIBATALKAN").length'),2)
 assert.equal(await ev('window.cancelFixture.slots[1].status'),'DIBUKA')
 await until('document.querySelector(".schedule-api-history").textContent.includes("Jadwal libur bersama")');assert.ok(await ev('document.querySelector(".schedule-api-history").textContent.includes("Jadwal libur bersama")'))
 assert.equal(await ev('[...document.querySelectorAll(".schedule-session-actions button")].find(b=>b.textContent==="Tambah Siswa ke Sesi").disabled'),true)
 await click('.detail-schedule-dialog > .schedule-dialog-close');await until('!document.querySelector("[role=dialog]")');await until('document.activeElement.id==="schedule-period-date"')
 assert.equal(await ev('document.querySelectorAll(".lesson-table tbody tr").length'),1)
 assert.ok(await ev('document.querySelector(".lesson-table").textContent.includes("Sesi dibatalkan")'))
 assert.equal(await ev('document.querySelector(".lesson-stat-grid article strong").textContent'),'0')
 assert.equal(await ev('[...document.querySelectorAll(".lesson-row-actions button")].find(b=>b.getAttribute("aria-label")?.startsWith("Edit Jadwal")).disabled'),true)
 console.log('PASS whole-session soft cancellation, reason/affected roster, stale preflight, error retention, single mutation/close lock, recurring sibling unchanged, history/raw confirmations retained, active capacity/statistics released and canceled trace row')
 await ev('history.pushState({},"","/admin/jadwal-les?date=2044-06-08");dispatchEvent(new PopStateEvent("popstate"))')
 await until('document.querySelector(".lesson-table")?.textContent.includes("8 Jun")')
 await click('.lesson-row-actions button[aria-label^="Lihat Detail"]');await until('document.querySelector("#session-students-title")')
 await ev('window.cancelFixture.detailError=true');await parentButton('Batalkan Sesi');await until('document.querySelector(".cancel-schedule-dialog .data-load-error")')
 await ev('window.cancelFixture.detailError=false');await click('.cancel-schedule-dialog .data-load-error button');await until('document.querySelector("#cancel-session-reason")')
 await fill('#cancel-session-reason','Uji hasil belum pasti');await ev('window.cancelFixture.mode="timeout"');await click('.cancel-schedule-dialog button[type=submit]');await until('document.querySelector(".cancel-session-inspection")')
 const count=await posts();assert.equal(await ev('document.querySelector(".cancel-schedule-dialog button[type=submit]").disabled'),true)
 await ev('[...document.querySelectorAll(".cancel-schedule-dialog button")].find(b=>b.textContent==="Periksa Hasil Pembatalan").click()');await until('document.querySelector(".cancel-session-inspection").textContent.includes("belum berstatus")')
 assert.equal(await posts(),count)
 await ev('[...document.querySelectorAll(".cancel-schedule-dialog button")].find(b=>b.textContent==="Kembali").click()');await until('!document.querySelector(".cancel-schedule-dialog")')
 await cancel();assert.equal(await ev('document.querySelector(".cancel-schedule-dialog button[type=submit]").disabled'),true);assert.equal(await posts(),count)
 assert.ok(await ev('window.cancelFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login"||c.method==="patch"&&c.url.startsWith("/schedules/"))'))
 console.log('PASS GET error/retry, timeout inspection/no retry/remount lock, keyboard nested focus trap/Escape/restoration, AX and 320–1440 responsive; initial single-student case preserved; all mutations mock')

 await click('.cancel-schedule-dialog .schedule-dialog-close');await until('!document.querySelector(".cancel-schedule-dialog")')
 await ev('window.cancelFixture.mode="success"')
 const confirmation='.enrollment-confirmation-dialog'
 const openConfirmation=async()=>{
   await click('button[aria-label="Ubah Konfirmasi: Peserta Fixture 1"]')
   await until('document.querySelector(".enrollment-confirmation-dialog [role=combobox]")')
 }
 const chooseConfirmation=async value=>{
   await click(confirmation+' [role=combobox]')
   await until('document.querySelector('+JSON.stringify('[role=option][data-value="'+value+'"]')+')')
   await click('[role=option][data-value="'+value+'"]')
   await until('!document.querySelector("[role=option]")')
 }
 await openConfirmation()
 assert.ok(await ev('document.querySelector(".enrollment-confirmation-dialog button[type=submit]").disabled'))
 assert.match(await ev('document.querySelector(".enrollment-confirmation-dialog [role=combobox]").textContent'),/Menunggu Jawaban/)
 for(const width of [320,375,390,768,1440]){
   await p.send('Emulation.setDeviceMetricsOverride',{width,height:700,deviceScaleFactor:1,mobile:width<768})
   await ev('new Promise(r=>requestAnimationFrame(r))')
   assert.ok(await ev('(()=>{const m=document.querySelector(".enrollment-confirmation-dialog");return m.scrollWidth<=m.clientWidth+1&&m.getBoundingClientRect().width<=innerWidth})()'),'Confirmation dialog must fit '+width)
 }
 await chooseConfirmation('DIKONFIRMASI')
 await ev('window.cancelFixture.mode="409"');await click(confirmation+' button[type=submit]')
 await until('document.querySelector(".enrollment-confirmation-dialog [role=alert]")?.textContent.includes("Data peserta berubah")')
 assert.ok(await ev('document.querySelector(".enrollment-confirmation-dialog button[type=submit]").disabled'))
 await click(confirmation+' .schedule-dialog-close');await until('!document.querySelector(".enrollment-confirmation-dialog")')
 await openConfirmation();await chooseConfirmation('DIKONFIRMASI')
 await ev('window.cancelFixture.mode="hold"')
 const beforeConfirm=await posts()
 await ev('document.querySelector(".enrollment-confirmation-dialog form").requestSubmit();document.querySelector(".enrollment-confirmation-dialog form").requestSubmit()')
 await until('window.cancelFixture.releases.length===1')
 await ev('window.cancelFixture.mode="success";window.cancelFixture.releases.splice(0).forEach(fn=>fn())')
 await until('!document.querySelector(".enrollment-confirmation-dialog")')
 assert.equal(await posts(),beforeConfirm+1)
 const participantId=await ev('window.cancelFixture.id(201)')
 assert.deepEqual(await ev('window.cancelFixture.calls.filter(c=>c.method==="patch").at(-1)'),{method:'patch',url:'/enrollments/'+participantId+'/confirmation',payload:{confirmationStatus:'DIKONFIRMASI'}})
 await openConfirmation()
 assert.match(await ev('document.querySelector(".enrollment-confirmation-dialog [role=combobox]").textContent'),/Konfirmasi Hadir/)
 await chooseConfirmation('MENUNGGU');await click(confirmation+' button[type=submit]')
 await until('!document.querySelector(".enrollment-confirmation-dialog")')
 assert.equal(await ev('window.cancelFixture.slots[1].enrollments[0].confirmationStatus'),'MENUNGGU')
 // Add companion rows only after the original whole-session assertions.
 await ev(`(()=>{const f=window.cancelFixture
 for(const [n,name,start,end,room] of [
 [3,'Waktu Sama','08:00','09:00',null],[4,'Waktu Beririsan','08:30','09:30',null],
 [5,'Waktu Berikutnya','09:00','10:00',null],[6,'Studio Berbeda','07:30','08:30',f.otherStudio]
 ]){
 const slot=f.slot(n), enrollment=slot.enrollments[0]
 Object.assign(slot,{startsAt:'2044-06-08T'+start+':00+08:00',endsAt:'2044-06-08T'+end+':00+08:00',enrollments:[enrollment],_count:{enrollments:1}})
 if(room)Object.assign(slot,{studioId:room.id,studio:room})
 enrollment.student.name=name
 f.slots.push(slot)
 }
 })()`)
 // Reopen Detail after a list reload so all four companion rows are mounted.
 await click('.detail-schedule-dialog > .schedule-dialog-close');await until('!document.querySelector(".detail-schedule-dialog")')
 await ev('[...document.querySelectorAll(".schedule-period-controls button")].find(b=>b.textContent==="Muat Ulang").click()')
 const capacityAt=(name,value)=>until(`[...document.querySelectorAll('.lesson-table tbody tr')].find(row=>row.querySelector('th')?.textContent.includes(${JSON.stringify(name)}))?.querySelector('.lesson-capacity-meta')?.textContent.includes(${JSON.stringify(value)})`)
 await capacityAt('Waktu Sama','3/8')
 await capacityAt('Waktu Beririsan','4/8')
 await capacityAt('Waktu Berikutnya','2/8')
 await capacityAt('Studio Berbeda','1/8')
 await click('.lesson-row-actions button[aria-label^="Lihat Detail: Peserta Fixture 1"]');await until('document.querySelector("#session-students-title")')
 await openConfirmation();await chooseConfirmation('DIBATALKAN')
 const beforeCapacity=await ev('window.cancelFixture.calls.length')
 const beforeCancel=await posts()
 await click(confirmation+' button[type=submit]')
 await until('document.querySelector(".enrollment-confirmation-dialog h2")?.textContent.includes("Batalkan Keikutsertaan")')
 assert.equal(await posts(),beforeCancel)
 await click(confirmation+' button[type=submit]')
 await until('!document.querySelector(".enrollment-confirmation-dialog")')
 await until('document.querySelector(".schedule-roster-capacity")?.textContent.includes("1 dari 3")&&document.querySelector(".detail-schedule-dialog .schedule-physical-capacity")?.textContent.includes("2/8")')
 assert.equal(await posts(),beforeCancel+1)
 assert.equal(await ev('window.cancelFixture.slots[1].status'),'DIBUKA')
 assert.deepEqual(await ev('window.cancelFixture.slots[1].enrollments.map(e=>e.confirmationStatus)'),['DIBATALKAN','MENUNGGU','DIBATALKAN'])
 assert.ok(await ev('!document.querySelector('+JSON.stringify('button[aria-label="Ubah Konfirmasi: Peserta Fixture 1"]')+')'))
 assert.match(await ev('document.querySelector(".schedule-inactive-participants").textContent'),/Peserta Fixture 1/)
 await capacityAt('Peserta Fixture 2','2/8')
 await capacityAt('Waktu Sama','2/8')
 await capacityAt('Waktu Beririsan','3/8')
 await capacityAt('Waktu Berikutnya','2/8')
 await capacityAt('Studio Berbeda','1/8')
 const refreshed=await ev('window.cancelFixture.calls.slice('+beforeCapacity+').filter(c=>c.url==="/capacity/studios").map(c=>c.params.startTime).sort()')
 assert.deepEqual(refreshed,['08:00','08:30'], 'Each affected interval refreshes once; unaffected intervals do not refetch')
 console.log('PASS manual confirmation: exact enrollment PATCH, all three statuses, conflict, duplicate-submit guard, individual cancellation, physical and class refresh, and five viewport widths')
}finally{await p.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Jakarta'}).catch(()=>{});await ev('if(window.cancelFixture){window.cancelFixture.api.defaults.adapter=window.cancelFixture.original;window.cancelFixture.api.defaults.baseURL=window.cancelFixture.originalBase;delete window.cancelFixture}').catch(()=>{});p.close()}
