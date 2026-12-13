import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p=await browserPage(),ev=x=>p.evaluate(x),until=x=>p.until('Boolean('+x+')')
const click=s=>ev('document.querySelector('+JSON.stringify(s)+').click()')
const fill=(s,v)=>ev('(()=>{const e=document.querySelector('+JSON.stringify(s)+');Object.getOwnPropertyDescriptor(e.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(v)+');e.dispatchEvent(new Event("input",{bubbles:true}))})()')
const choose=async(s,v)=>{await click(s);await until('document.querySelector("[role=option]")');await ev('[...document.querySelectorAll("[role=option]")].find(e=>e.dataset.value==='+JSON.stringify(v)+').click()');await until('!document.querySelector("[role=option]")')}
const edit=async()=>{await click('.lesson-row-actions button[aria-label^="Edit Jadwal"]');await until('document.querySelector(".edit-schedule-dialog")');await until('document.querySelector("#new-schedule-capacityChoice")&&!document.querySelector("#new-schedule-capacityChoice").disabled');await ev('Promise.all(document.getAnimations().filter(a=>a.effect?.target?.closest?.(".edit-schedule-dialog")&&a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))')}
const close=async()=>{await click('.schedule-dialog-close');await until('!document.querySelector("[role=dialog]")')}
const set=x=>ev('Object.assign(window.editFixture,'+x+')')
const posts=()=>ev('window.editFixture.calls.filter(x=>x.method==="patch").length')
try {
 await p.send('Page.navigate',{url:'http://localhost:5173/login'});await until('document.querySelector("#username")')
 await p.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 await ev(`(async()=>{
 const {api}=await import('/src/services/api.js'),id=n=>'a2000000-0000-4000-8000-'+String(n).padStart(12,'0')
 const teacher={id:id(90),teacherCode:'PGJ-FIXTURE',whatsapp:'6281200000001',isActive:true,user:{id:id(89),name:'Pengajar Fixture',isActive:true}}
 const instrument={id:id(91),name:'Piano Fixture',isActive:true},studio={id:id(92),name:'Studio Fixture',address:'Alamat Studio Fixture',maxCapacity:8,isActive:true,branchId:id(93)}
 const enroll=(s,status='MENUNGGU')=>({id:id(100+s),scheduleId:id(1),studentId:id(200+s),student:{id:id(200+s),name:'Siswa Fixture '+s},confirmationStatus:status})
 const slot={id:id(1),teacherId:teacher.id,teacher,instrumentId:instrument.id,instrument,studioId:studio.id,studio,startsAt:'2035-01-01T08:00:00+08:00',endsAt:'2035-01-01T09:00:00+08:00',updatedAt:'2035-01-01T00:00:00+08:00',status:'DIBUKA',locationType:'STUDIO',capacity:5,visitAddress:null,visitNotes:null,recurringScheduleId:id(999),_count:{enrollments:2},enrollments:[enroll(1),enroll(2,'DIKONFIRMASI'),enroll(3,'DIBATALKAN')]}
 const a=window.editFixture={api,original:api.defaults.adapter,originalBase:api.defaults.baseURL,id,slot,history:[],calls:[],mode:'success',detailMode:'success',catalogMode:'success',capacityMode:'success',releases:[],revision:0}
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
 a.calls.push({url:config.url,method:config.method,params:config.params,payload:config.data?JSON.parse(config.data):null})
 const ok=data=>({config,status:200,headers:{},data:{success:true,data}})
 if(config.url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:{id:id(800),role:'ADMIN'}})
 if(config.url==='/auth/me')return ok({id:id(800),name:'Admin Fixture',role:'ADMIN',isActive:true})
 if(config.url==='/teachers')return ok(a.catalogMode==='empty'?[]:[{...teacher,instruments:[{instrument}],studios:[{studio}]}])
 if(config.url==='/studios')return ok([studio])
 if(config.url==='/instruments')return ok([instrument])
 if(config.url==='/schedules')return ok([a.slot].filter(s=>Date.parse(s.startsAt)>=Date.parse(config.params.from)&&Date.parse(s.startsAt)<=Date.parse(config.params.to)))
 if(config.url.endsWith('/history'))return ok(a.history)
 if(config.url==='/capacity/studios'){
 if(a.capacityMode==='error')throw {config,response:{status:500,data:{}}}
 const used=config.params.excludeScheduleId?1:3,remaining=a.capacityMode==='full'?1:8-used
 const start=config.params.startTime.split(':').map(Number),end=(start[0]*60+start[1]+30)%1440
 return ok({...config.params,endTime:String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0'),studios:[{studioId:studio.id,name:studio.name,capacity:8,used:8-remaining,remaining,isFull:remaining===0}]})
 }
 if(config.method==='patch'){
 if(a.mode==='hold')await new Promise(resolve=>a.releases.push(resolve))
 if(a.mode==='timeout')throw {config,code:'ECONNABORTED',request:{}}
 if(['400','401','403','409','500'].includes(a.mode))throw {config,response:{status:Number(a.mode),data:{message:'Jadwal bentrok atau kapasitas tidak tersedia'}}}
 const data=JSON.parse(config.data);delete data.reason
 a.slot={...a.slot,...data,updatedAt:'2035-01-01T00:'+String(++a.revision).padStart(2,'0')+':00+08:00'}
 a.history.push({id:id(500+a.revision),createdAt:'2035-01-01T00:01:00+08:00',action:'DIUBAH',reason:JSON.parse(config.data).reason,actor:{id:id(800),name:'Admin Fixture'}})
 return ok(a.slot)
 }
 if(config.url==='/schedules/'+id(1)){
 if(a.detailMode==='error')throw {config,response:{status:500,data:{}}}
 if(a.detailMode==='past')return ok({...a.slot,startsAt:'2000-01-01T08:00:00+08:00',endsAt:'2000-01-01T09:00:00+08:00'})
 if(a.detailMode==='finished')return ok({...a.slot,status:'SELESAI'})
 return ok(a.slot)
 }
 throw Error('Forbidden fixture endpoint '+config.url)
 }
 })()`)
 await fill('#username','fixture');await fill('#password','fixture');await click('button[type=submit]');await until('location.pathname==="/admin/dashboard"')
 await ev('history.pushState({},"","/admin/jadwal-les?date=2035-01-01");dispatchEvent(new PopStateEvent("popstate"))')
 await until('document.querySelector(".lesson-row-actions")')
 await edit()
 assert.ok(await ev('document.querySelector("#edit-participants-title").parentElement.textContent.includes("Siswa Fixture 1")&&document.querySelector("#edit-participants-title").parentElement.textContent.includes("Siswa Fixture 2")'))
 assert.ok(await ev('document.querySelector(".edit-schedule-dialog").textContent.includes("hanya untuk pertemuan ini")'))
 assert.equal(await ev('document.querySelector("[name=studentId]")'),null)
 assert.equal(await ev('document.querySelector("#new-schedule-instrument").readOnly'),true)
 assert.equal(await ev('document.querySelectorAll(".edit-schedule-dialog .schedule-participant-list").length'),0)
 assert.equal(await ev('document.querySelectorAll(".schedule-edit-participants-section > .schedule-edit-participants > li").length'),2)
 assert.ok(await ev('document.querySelector(".schedule-edit-participants").textContent.includes("Konfirmasi: Menunggu")'))
 assert.equal(await ev('document.querySelector("label[for=new-schedule-capacityChoice]").textContent.replace("*","")'),'Kapasitas Sesi')
 assert.equal(await ev('document.querySelector("#edit-schedule-reason").tagName'),'TEXTAREA')
 assert.equal(await ev('document.querySelector("#edit-schedule-reason").maxLength'),500)
 assert.ok(await ev('document.querySelector("#edit-schedule-reason").placeholder.length>0'))
 assert.equal(await ev('document.querySelector("#edit-reason-help")'),null)
 assert.equal(await ev('document.querySelector(".schedule-edit-capacity-details").open'),false)
 assert.equal(await ev('document.querySelector(".schedule-edit-capacity-details summary").textContent'),'Lihat Rincian Kapasitas')
 const fitPairs=[['#new-schedule-instrument','#new-schedule-teacherId'],['#new-schedule-date','#new-schedule-durationMinutes'],['#new-schedule-startTime','#new-schedule-endTime']]
 for(const [left,right] of fitPairs)assert.ok(await ev('(()=>{const a=document.querySelector('+JSON.stringify(left)+').getBoundingClientRect(),b=document.querySelector('+JSON.stringify(right)+').getBoundingClientRect();return Math.abs(a.top-b.top)<2&&b.left>a.left&&Math.abs(a.height-b.height)<2&&a.height>=48})()'))
 await ev('document.querySelector("#edit-schedule-reason").focus()')
 assert.equal(await ev('getComputedStyle(document.querySelector("#edit-schedule-reason")).borderRadius'),'14px')
 assert.equal(await ev('getComputedStyle(document.querySelector("#edit-schedule-reason")).outlineStyle'),'solid')

 const before=await posts()
 await click('.edit-schedule-dialog button[type=submit]');await until('document.querySelector(".edit-schedule-dialog").textContent.includes("Belum ada perubahan")')
 assert.equal(await posts(),before)
 await choose('#new-schedule-capacityChoice','1');await fill('#edit-schedule-reason','ab');await click('.edit-schedule-dialog button[type=submit]');await until('document.querySelector("#new-schedule-capacityChoice-error")')
 assert.equal(await posts(),before)
 assert.ok(await ev('document.querySelector("#edit-reason-error").textContent.includes("3–500")'))
 assert.equal(await ev('document.querySelector("#edit-schedule-reason").getAttribute("aria-describedby")'),'edit-reason-error')
 await choose('#new-schedule-capacityChoice','3');await fill('#edit-schedule-reason','Penyesuaian sesi bersama')
 await choose('#new-schedule-startTime','09:00');await choose('#new-schedule-durationMinutes','90')
 await until('!document.querySelector("#new-schedule-capacityChoice").disabled')
 assert.ok(await ev('window.editFixture.calls.filter(c=>c.url==="/capacity/studios"&&c.params.excludeScheduleId).every(c=>c.params.excludeScheduleId===window.editFixture.slot.id)'))
 await set('{mode:"hold"}')
 await ev('document.querySelector(".edit-schedule-dialog form").requestSubmit();document.querySelector(".edit-schedule-dialog form").requestSubmit()')
 await until('window.editFixture.calls.filter(c=>c.method==="patch").length===1')
 assert.equal(await ev('document.querySelector(".edit-schedule-dialog button[type=submit]").disabled'),true)
 await click('.schedule-dialog-close');assert.ok(await ev('!!document.querySelector(".edit-schedule-dialog")'))
 await set('{mode:"success"}');await ev('window.editFixture.releases.splice(0).forEach(fn=>fn())')
 await until('!document.querySelector(".edit-schedule-dialog")');await until('document.querySelector(".lesson-table").textContent.includes("09:00")')
 assert.equal(await posts(),before+1)
 assert.ok(await ev('window.editFixture.calls.at(-1).method==="get"'))
 assert.equal(await ev('window.editFixture.slot.enrollments.length'),3)
 await edit()
 await choose('#new-schedule-location','Visit')
 await fill('#edit-schedule-visitAddress','Alamat Visit Fixture Baru');await fill('#edit-schedule-visitNotes','Masuk pintu samping');await fill('#edit-schedule-reason','Pindah lokasi sesi')
 await click('.edit-schedule-dialog button[type=submit]');await until('!document.querySelector(".edit-schedule-dialog")')
 assert.equal(await ev('window.editFixture.slot.studioId'),null)
 assert.equal(await ev('window.editFixture.slot.recurringScheduleId'),await ev('window.editFixture.id(999)'))
 await edit();await choose('#new-schedule-location',await ev('window.editFixture.id(92)'));await until('!document.querySelector("#new-schedule-capacityChoice").disabled');await click('.edit-schedule-dialog button[type=submit]');await until('!document.querySelector(".edit-schedule-dialog")')
 assert.equal(await ev('window.editFixture.slot.visitAddress'),null);assert.equal(await ev('window.editFixture.slot.visitNotes'),null)
 console.log('PASS actual Edit form, complete read-only roster, recurring single occurrence, no-op/validation, exclude capacity, double submit, close lock, success refresh and Studio/Visit clearing')
 for(const mode of ['409','timeout']){
 await edit();await choose('#new-schedule-startTime',mode==='409'?'11:00':'12:00');await until('!document.querySelector("#new-schedule-capacityChoice").disabled');await set('{mode:'+JSON.stringify(mode)+'}')
 const count=await posts();await click('.edit-schedule-dialog button[type=submit]')
 if(mode==='409'){await until('document.querySelector(".schedule-form-error[role=alert]").textContent.includes("bentrok")');assert.ok(await ev('document.querySelector("#new-schedule-startTime").textContent.includes("11:00")'))}
 else{await until('document.querySelector(".schedule-uncertain-result")');assert.equal(await ev('document.querySelector(".edit-schedule-dialog button[type=submit]").disabled'),true);await ev('[...document.querySelectorAll(".schedule-uncertain-result button")].find(e=>e.textContent.startsWith("Periksa Hasil Perubahan")).click()');await until('document.querySelector(".schedule-uncertain-result").textContent.includes("belum sesuai")');assert.equal(await ev('document.querySelector(".edit-schedule-dialog button[type=submit]").disabled'),true);await ev('[...document.querySelectorAll(".schedule-uncertain-result button")].find(e=>e.textContent==="Lihat Jadwal Saat Ini").click()');await until('!document.querySelector(".edit-schedule-dialog")');assert.ok(await ev('document.querySelector(".schedule-saved-notice").textContent.includes("Data jadwal sudah diperiksa")'))}
 assert.equal(await posts(),count+1);if(await ev('!!document.querySelector("[role=dialog]")'))await close();await set('{mode:"success"}')
 }
 await edit()
 await set('{capacityMode:"full"}');await choose('#new-schedule-startTime','13:00');await until('document.querySelector(".edit-schedule-dialog").textContent.includes("Tempat belum cukup")');assert.equal(await ev('document.querySelector(".edit-schedule-dialog button[type=submit]").disabled'),true)
 await set('{capacityMode:"error"}');await choose('#new-schedule-startTime','14:00');await until('document.querySelector(".edit-schedule-dialog .data-load-error")')
 assert.equal(await ev('document.querySelector(".edit-schedule-dialog button[type=submit]").disabled'),true)
 await set('{capacityMode:"success"}');await ev('[...document.querySelectorAll(".edit-schedule-dialog button")].find(b=>b.textContent==="Muat Ulang Pilihan").click()');await until('!document.querySelector("#new-schedule-capacityChoice").disabled')
 const ax=await p.send('Accessibility.getFullAXTree');assert.ok(ax.nodes.some(n=>!n.ignored&&n.name?.value==='Edit Jadwal'&&n.role?.value==='dialog'))
 await p.send('Page.bringToFront');await ev('document.querySelector("#edit-schedule-reason").focus()')
 for(let i=0;i<8;i++){for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9});assert.ok(await ev('!!document.activeElement.closest("[role=dialog]")'))}
 await ev('[...document.querySelectorAll("[data-sonner-toaster] [data-close-button]")].forEach(button=>button.click())')
 await until('!document.querySelector("[data-sonner-toast][data-visible=true]")')
 for(const[width,height]of[[320,568],[375,667],[390,844],[430,932],[768,1024],[1024,768],[1440,900]]){
  await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768})
  await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector(".edit-schedule-dialog").scrollWidth<=document.querySelector(".edit-schedule-dialog").clientWidth+1'))
  for(const[left,right]of fitPairs){
   const layout=await ev('(()=>{const a=document.querySelector('+JSON.stringify(left)+').getBoundingClientRect(),b=document.querySelector('+JSON.stringify(right)+').getBoundingClientRect();return {same:Math.abs(a.top-b.top)<2,vertical:b.top>a.top,leftHeight:a.height,rightHeight:b.height}})()')
   assert.ok(width>550?layout.same:layout.vertical)
   assert.ok(layout.leftHeight>=48&&layout.rightHeight>=48)
  }
  await ev('document.querySelector(".edit-schedule-dialog").scrollTop=0')
  if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-edit-ui-layout-'+width+'.png',Buffer.from(shot.data,'base64'))}
  await ev('(()=>{const dialog=document.querySelector(".edit-schedule-dialog");dialog.scrollTop=dialog.scrollHeight})()')
  assert.ok(await ev('[...document.querySelectorAll(".schedule-edit-footer button")].every(b=>{const r=b.getBoundingClientRect(),d=document.querySelector(".edit-schedule-dialog").getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom+1})'))
  if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-edit-ui-footer-'+width+'.png',Buffer.from(shot.data,'base64'))}
 }
 await close();assert.ok(await ev('document.activeElement.getAttribute("aria-label")?.startsWith("Edit Jadwal")'))
 for(const detailMode of ['past','finished']){await set('{detailMode:'+JSON.stringify(detailMode)+'}');await click('.lesson-row-actions button[aria-label^="Edit Jadwal"]');await until('document.querySelector(".edit-schedule-dialog form")');assert.equal(await ev('document.querySelector(".edit-schedule-dialog button[type=submit]").disabled'),true);assert.equal(await ev('!!document.querySelector("#new-schedule-startTime")'),false);await close()}
 await set('{detailMode:"success"}')
 // Existing slots may retain their stored duration even if it is outside the create choices.
 await ev('window.editFixture.slot={...window.editFixture.slot,endsAt:"2035-01-01T11:30:00+08:00"}')
 await edit()
 assert.ok(await ev('document.querySelector("#new-schedule-durationMinutes").textContent.includes("150 menit")'))
 await choose('#new-schedule-startTime','10:00')
 await until('!document.querySelector("#new-schedule-capacityChoice").disabled')
 assert.equal(await ev('document.querySelector("#new-schedule-endTime").value'),'12:30 WITA')
 assert.equal(await ev('document.querySelectorAll(".schedule-edit-capacity-details li").length'),5)
 await click('.edit-schedule-dialog button[type=submit]')
 await until('!document.querySelector(".edit-schedule-dialog")')
 assert.equal(await ev('window.editFixture.slot.endsAt'),'2035-01-01T12:30:00+08:00')
 console.log('PASS stored 150-minute option, WITA end time, five capacity intervals and PATCH after changing the start time')
 assert.ok(await ev('window.editFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login"||c.method==="patch"&&c.url==="/schedules/"+window.editFixture.id(1))'))
 console.log('PASS capacity full/error/retry, backend conflict retains input, timeout GET-only inspection and locked retry, past/finished restrictions, keyboard focus trap/restoration, AX and responsive layouts; no transfer/cancel/delete or real API mutations')
}finally{await p.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Jakarta'}).catch(()=>{});await ev('if(window.editFixture){window.editFixture.api.defaults.adapter=window.editFixture.original;window.editFixture.api.defaults.baseURL=window.editFixture.originalBase;delete window.editFixture}').catch(()=>{});p.close()}
