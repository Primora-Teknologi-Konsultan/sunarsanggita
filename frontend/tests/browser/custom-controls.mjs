import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p=await browserPage()
const fill=async(selector,value)=>{
 if(await p.evaluate(`document.querySelector(${JSON.stringify(selector)})?.classList.contains('app-date-control')`)){
  await click(selector);await p.until('!!document.querySelector(".app-calendar-popup")');
  await select('.app-calendar-popup button[aria-label="Tahun"]',value.slice(0,4));await select('.app-calendar-popup button[aria-label="Bulan"]',String(Number(value.slice(5,7))));
  await p.evaluate(`[...document.querySelectorAll('.app-calendar-popup [data-date]')].find(x=>x.dataset.date===${JSON.stringify(value)}).click()`);await p.until('!document.querySelector(".app-calendar-popup")');return
 }
 return p.evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`)
}
const select=async(selector,value)=>{
 await click(selector);
 if(!await p.evaluate('!!document.querySelector("[role=option]")')){await p.evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40})}
 await p.until(`!![...document.querySelectorAll('[role=option]')].find(x=>x.dataset.value===${JSON.stringify(value)})`);
 await p.evaluate(`[...document.querySelectorAll('[role=option]')].find(x=>x.dataset.value===${JSON.stringify(value)}).click()`);
 await p.until(`!document.querySelector('[role=option]')`)
}

const click=async selector=>{await p.evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:"center"})`);await p.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))");return p.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`)}
const button=text=>p.evaluate(`[...document.querySelectorAll('button')].find(x=>x.textContent.startsWith(${JSON.stringify(text)})).click()`)
const route=async path=>{await p.evaluate(`history.pushState({},'',${JSON.stringify(path)});dispatchEvent(new PopStateEvent('popstate'))`);await p.until(`location.pathname+location.search===${JSON.stringify(path)}`)}
const close=async()=>{await click('.schedule-dialog-close');await p.until('!document.querySelector("[role=dialog]")')}
const set=expression=>p.evaluate('window.createFixture.'+expression)
const open=async()=>{await click('.lesson-add-button');await p.until('!!document.querySelector("#new-schedule-studentId")&&!document.querySelector("#new-schedule-studentId").disabled')}
const setupForm=async()=>{const id=await p.evaluate('window.createFixture.ids');await select('#new-schedule-studentId',id.student);await fill('#new-schedule-capacity','2');await select('#new-schedule-teacherId',id.teacher);await fill('#new-schedule-date','2026-12-15');await select('#new-schedule-location',id.studio);await select('#new-schedule-durationMinutes','60');await select('#new-schedule-startTime','08:00')}
try{
 await p.send('Page.navigate',{url:'http://localhost:5173/login'});await p.until('!!document.querySelector("#username")')
 await p.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 await p.evaluate(`(async()=>{
  const {api}=await import('/src/services/api.js');const id=n=>'91000000-0000-4000-8000-'+String(n).padStart(12,'0');
  const instrument={id:id(2),name:'Piano Fixture',isActive:true},otherInstrument={id:id(9),name:'Instrumen Fixture Lain',isActive:true};
  const studio={id:id(4),name:'Studio Fixture',address:'Alamat Studio Fixture',maxCapacity:8,branchId:id(40),isActive:true};
  const teacher={id:id(3),teacherCode:'PGJ-FIXTURE',whatsapp:'6281200000001',isActive:true,user:{id:id(30),name:'Pengajar Fixture',isActive:true},instruments:[{instrument}],studios:[{studio}]};
  const student={id:id(1),name:'Siswa Fixture',status:'AKTIF',whatsapp:'6281200000001',guardianId:null,guardian:null,instruments:[{isPrimary:true,instrument}]};
  const a=window.createFixture={api,original:api.defaults.adapter,ids:{student:id(1),teacher:id(3),studio:id(4)},students:[student,{...student,id:id(8),name:'Siswa Instrumen Lain',instruments:[{isPrimary:true,instrument:otherInstrument}]},{...student,id:id(7),name:'Siswa Tambahan Fixture'},{...student,id:id(6),name:'Siswa Cadangan Fixture'}],teachers:[teacher],instruments:[instrument,otherInstrument],studios:[studio],calls:[],slots:[],postMode:'hold',enrollMode:'hold',catalogMode:'success',capacityMode:'success',capacityActive:0,capacityPeak:0,releases:[]};
  api.defaults.adapter=async config=>{
   a.calls.push({url:config.url,method:config.method,params:config.params,payload:config.data?JSON.parse(config.data):null});
   const ok=data=>({config,status:200,headers:{},data:{success:true,data}}),fail=status=>{throw {config,response:{status,data:{message:status===409?'Kapasitas studio penuh pada waktu yang dipilih':'Data tidak valid fixture'}}}};
   if(config.url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:{id:id(99),role:'ADMIN'}});
   if(config.url==='/guardians')return ok([]);if(config.url==='/branches')return ok([{id:id(40),name:'Cabang Fixture',isActive:true}]);if(config.url==='/auth/me')return ok({id:id(99),name:'Admin Fixture',role:'ADMIN',isActive:true});
   if(['/students','/teachers','/studios','/instruments'].includes(config.url)){if(a.catalogMode==='error')fail(500);return ok(a.catalogMode==='empty'?[]:a[config.url.slice(1)])}
   if(config.url.startsWith('/students/'))return ok(a.students.find(x=>x.id===config.url.split('/').at(-1)));
   if(config.url==='/capacity/studios'){a.capacityActive++;a.capacityPeak=Math.max(a.capacityPeak,a.capacityActive);try{await new Promise(r=>setTimeout(r,20));if(a.capacityMode==='hold')await new Promise((resolve,reject)=>{a.capacityReleases??=[];a.capacityReleases.push(resolve);if(config.signal?.aborted)reject({config,code:'ERR_CANCELED'});else config.signal?.addEventListener('abort',()=>reject({config,code:'ERR_CANCELED'}),{once:true})});if(a.capacityMode==='error'||a.capacityFailDate===config.params.date)fail(500);const [h,m]=config.params.startTime.split(':').map(Number),next=(h*60+m+30)%1440;return ok({...config.params,endTime:String(Math.floor(next/60)).padStart(2,'0')+':'+String(next%60).padStart(2,'0'),studios:a.capacityMode==='missing'?[]:[{studioId:studio.id,name:studio.name,capacity:a.capacityMax??8,used:a.capacityUsages?.[config.params.date+'/'+config.params.startTime]??0,remaining:Math.max(0,(a.capacityMax??8)-(a.capacityUsages?.[config.params.date+'/'+config.params.startTime]??0)),isFull:(a.capacityUsages?.[config.params.date+'/'+config.params.startTime]??0)>=(a.capacityMax??8)}]})}finally{a.capacityActive--}}
   if(config.url==='/schedules/recurring')return ok(a.recurringMode==='cleanup'?[{id:id(88),studentId:student.id,teacherId:teacher.id,instrumentId:instrument.id,startTime:'08:00',sessions:[]},{id:id(89),studentId:student.id,teacherId:teacher.id,instrumentId:instrument.id,startTime:'08:00',sessions:[]}]:[]);
if(config.url==='/schedules/recurring-with-enrollment'){
 const payload=JSON.parse(config.data);a.slots=[{id:id(5),startsAt:payload.firstDate+'T08:00:00+08:00',endsAt:payload.firstDate+'T09:00:00+08:00',updatedAt:payload.firstDate+'T08:00:00+08:00',teacherId:teacher.id,teacher,instrumentId:instrument.id,instrument,studioId:studio.id,studio,status:'DIBUKA',locationType:'STUDIO',capacity:2,_count:{enrollments:1}}];
 if(a.recurringMode==='timeout')throw {config,request:{},code:'ECONNABORTED'};fail(500);
}
if(config.url==='/schedules/with-enrollment'){

    if(a.postMode==='hold')await new Promise(r=>a.releases.push(r));
    if(a.postMode==='network')throw {config,request:{},code:'ECONNABORTED'};
    if(typeof a.postMode==='number')fail(a.postMode);
    const payload=JSON.parse(config.data),slot={...payload,id:id(5),updatedAt:payload.startsAt,teacher,instrument,studio:payload.studioId?studio:null,status:'DIBUKA',_count:{enrollments:0}};
    const enrollment={id:id(6),scheduleId:slot.id,studentId:student.id,student,confirmationStatus:'MENUNGGU'};a.slots=[{...slot,enrollments:[enrollment]}];return ok({schedule:slot,enrollment,derivedInstrumentId:instrument.id});
   }
   if(config.url.endsWith('/enrollments')&&config.method==='post'){
    if(a.enrollMode==='hold')await new Promise(r=>a.releases.push(r));if(a.enrollMode==='network')throw {config,request:{},code:'ECONNABORTED'};if(typeof a.enrollMode==='number')fail(a.enrollMode);
    const slot=a.slots[0],payload=JSON.parse(config.data),student=a.students.find(x=>x.id===payload.studentId),row={id:id(77),scheduleId:slot.id,studentId:student.id,student,confirmationStatus:'MENUNGGU'};slot.enrollments.push(row);return ok(row);
   }
   if(config.url==='/schedules')return ok(a.slots.filter(row=>Date.parse(row.startsAt)>=Date.parse(config.params.from)&&Date.parse(row.startsAt)<=Date.parse(config.params.to)));
   if(config.url.endsWith('/history'))return ok([]);
   if(config.url.startsWith('/schedules/'))return ok(a.slots.find(x=>x.id===config.url.split('/').at(-1)));
   throw Error('Unexpected endpoint '+config.url);
  };
 })()`)
 await fill('#username','fixture');await fill('#password','fixture');await click('button[type=submit]');await p.until('location.pathname==="/admin/dashboard"');await route('/admin/jadwal-les');await p.until('!!document.querySelector(".lesson-table")')
 await open();
 const key=async(key,code=key)=>{await p.send('Input.dispatchKeyEvent',{type:'keyDown',key,code});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key,code})};
 await click('#new-schedule-studentId');await p.until('!!document.querySelector(".app-combo-search input")');await fill('.app-combo-search input','Tambahan');assert.equal(await p.evaluate('document.querySelectorAll(".app-combo-options [role=option]").length'),1);await key('Enter');await p.until('!document.querySelector(".app-combo-popup")');assert.ok(await p.evaluate('document.querySelector("#new-schedule-studentId").textContent.includes("Tambahan")'));await p.until('document.activeElement.id==="new-schedule-studentId"');
 await select('#new-schedule-teacherId',await p.evaluate('window.createFixture.ids.teacher'));await select('#new-schedule-scheduleType','recurring');await fill('#new-schedule-date','2026-12-15');await fill('#new-schedule-untilDate','2026-12-29');assert.equal(await p.evaluate('document.querySelector("#new-schedule-date").value'),'2026-12-15');assert.ok(await p.evaluate('document.querySelector("#new-schedule-date").textContent.includes("15/12/2026")'));
 await click('#new-schedule-date');await p.until('!!document.querySelector(".app-calendar-popup")');await p.evaluate('[...document.querySelectorAll("[data-date]")].find(x=>x.dataset.date==="2026-12-15").focus()');await key('ArrowRight');await p.until('document.activeElement.dataset.date==="2026-12-16"');await key('PageDown');await p.until('document.activeElement.dataset.date==="2027-01-16"');await key('Escape');await p.until('!document.querySelector(".app-calendar-popup")');await p.until('document.activeElement.id==="new-schedule-date"');assert.equal(await p.evaluate('document.querySelector("#new-schedule-date").value'),'2026-12-15');
 await click('#new-schedule-untilDate');await p.until('!!document.querySelector(".app-calendar-popup")');assert.ok(await p.evaluate('[...document.querySelectorAll("[data-date]")].find(x=>x.dataset.date==="2026-12-14").disabled'));await key('Escape');await p.until('!document.querySelector(".app-calendar-popup")');
 await select('#new-schedule-durationMinutes','60');await select('#new-schedule-startTime','08:00');await select('#new-schedule-location',await p.evaluate('window.createFixture.ids.studio'));await p.until('!document.querySelector("#new-schedule-capacity").disabled');await select('#new-schedule-capacity','2');
 for(const[width,height]of[[320,568],[375,667],[390,844],[430,932],[768,1024],[1024,768],[1440,900]]){
  await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await click('#new-schedule-date');await p.until('!!document.querySelector(".app-calendar-popup")');await p.until('(()=>{const r=document.querySelector(".app-calendar-popup").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})()');assert.ok(await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'));const ax=await p.send('Accessibility.getFullAXTree');assert.ok(ax.nodes.some(n=>!n.ignored&&n.name?.value==='Bulan sebelumnya'));if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-custom-calendar-'+width+'.png',Buffer.from(shot.data,'base64'))}await key('Escape');await p.until('!document.querySelector(".app-calendar-popup")');
 }
 await click('#new-schedule-studentId');await p.until('!!document.querySelector(".app-combo-popup")');const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-custom-combobox.png',Buffer.from(shot.data,'base64'));await key('Escape');await p.until('!document.querySelector(".app-combo-popup")');await p.until('document.activeElement.id==="new-schedule-studentId"');await close();
await route('/admin/data-siswa');await p.until('!!document.querySelector(".student-table")');await button('Tambah Siswa');await p.until('!!document.querySelector("#new-schedule-instrument")');await select('#new-schedule-instrument',await p.evaluate('window.createFixture.instruments[0].id'));assert.ok(await p.evaluate('document.querySelector("#new-schedule-instrument").textContent.includes("Piano")'));await close();
 await route('/admin/data-pengajar');await p.until('!!document.querySelector(".teacher-table")');await button('Tambah Pengajar');await p.until('!!document.querySelector("#multi-select-instruments")');await click('#multi-select-instruments');await click('#multi-select-instruments-options input');assert.ok(await p.evaluate('document.querySelector("#multi-select-instruments-options input").checked'));await close();
 await route('/admin/data-studio');await p.until('!!document.querySelector(".studio-table")');await button('Tambah Studio');await p.until('!!document.querySelector("[role=dialog] form")');assert.ok(await p.evaluate('document.querySelectorAll("[role=dialog] form input").length>=3'));await close();
 console.log('PASS master form regression: custom Student instrument selection, existing Teacher multiselect, Studio form, cancel without mutation');
 assert.equal(await p.evaluate('window.createFixture.calls.some(x=>x.method!=="get"&&x.url!=="/auth/login"&&x.url!=="/schedules/with-enrollment")'),false);
 console.log('PASS searchable student/teacher combobox, Enter/select/Escape/focus return, DD/MM/YYYY display with unchanged YYYY-MM-DD in Los Angeles timezone, calendar arrows/PageDown/min disabled, portaled calendar bounds across seven viewports and AX tree; no non-auth mutations');
}finally{await p.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Jakarta'}).catch(()=>{});await p.evaluate('if(window.createFixture){window.createFixture.api.defaults.adapter=window.createFixture.original;delete window.createFixture}').catch(()=>{});p.close()}
