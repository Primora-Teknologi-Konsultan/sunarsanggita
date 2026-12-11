import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p=await browserPage()
const evaluate=x=>p.evaluate(x),until=x=>p.until('Boolean('+x+')')
const click=x=>evaluate('document.querySelector('+JSON.stringify(x)+').click()')
const fill=(s,v)=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(v)+');e.dispatchEvent(new Event("input",{bubbles:true}))})()')
const key=async(k,c)=>{await p.send('Page.bringToFront');for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:k,code:k===" "?"Space":k,windowsVirtualKeyCode:c,...(type==='keyDown'&&['Enter',' '].includes(k)?{text:k==='Enter'?'\r':' ',unmodifiedText:k==='Enter'?'\r':' '}:{})})}
const mode=x=>evaluate('window.teacherFixture.mode='+JSON.stringify(x))
const ready=()=>until('document.querySelector("#teacher-today-title") && !document.querySelector("#teacher-today-title").closest("section").hasAttribute("aria-busy")')
const refresh=async()=>{await click('[aria-label="Muat ulang jadwal hari ini"]');await ready()}
const login=async()=>{await click('input[value="pengajar"]');await fill('#teacherCode','PGJ-FIXTURE');await fill('#pin','000001');await click('button[type=submit]');await until('location.pathname==="/pengajar/dashboard"');await ready()}
const section='document.querySelector("#teacher-today-title").closest("section")'
try {
 await p.send('Page.navigate',{url:'http://localhost:5173/login'});await until('document.querySelector("#username")')
 await p.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 await evaluate(`(async()=>{
 const {api}=await import('/src/services/api.js'),d=await import('/src/utils/scheduleDates.js')
 const id=n=>'99000000-0000-4000-8000-'+String(n).padStart(12,'0'),today=d.scheduleDate(),teacherId=id(90)
 const instrument={id:id(91),name:'Piano Fixture'},studio={id:id(92),name:'Studio Fixture'}
 const enroll=(n,s,status='MENUNGGU')=>({id:id(n*100+s),scheduleId:id(n),studentId:id(10000+s),student:{id:id(10000+s),name:'Siswa Fixture '+s},confirmationStatus:status})
 const make=(n,date=today,extra={})=>({id:id(n),teacherId,teacher:{id:teacherId,user:{name:'Pengajar Fixture'}},instrumentId:instrument.id,instrument,studioId:studio.id,studio,startsAt:date+'T08:00:00+08:00',endsAt:date+'T09:00:00+08:00',updatedAt:today+'T00:00:00+08:00',status:'DIBUKA',locationType:'STUDIO',capacity:5,_count:{enrollments:2},enrollments:[enroll(n,1),enroll(n,2),enroll(n,3,'DIBATALKAN')],...extra})
 const normal=[make(1),make(2,today,{startsAt:today+'T10:00:00+08:00',endsAt:today+'T11:00:00+08:00',locationType:'VISIT',studioId:null,studio:null,visitAddress:'Alamat Visit Fixture',visitNotes:'Pintu samping',enrollments:[enroll(2,1)],_count:{enrollments:1}}),make(3,today,{enrollments:[],_count:{enrollments:0}}),make(4,today,{status:'DIBATALKAN'}),...Array.from({length:10},(_,n)=>make(n+10,d.shiftScheduleDate(today,1+n*7),{recurringScheduleId:id(999)}))]
 const a=window.teacherFixture={api,original:api.defaults.adapter,originalBase:api.defaults.baseURL,normal,mode:'normal',calls:[],spoken:[],cancels:0,active:0,peak:0,releases:[],profileId:teacherId}
 Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}})
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[{lang:'id-ID'}],cancel:()=>a.cancels++,speak:u=>a.spoken.push(u)}})
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
 a.calls.push({url:config.url,method:config.method})
 const ok=data=>({config,status:200,headers:{},data:{success:true,data}})
 if(config.url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:{id:id(800),role:'PENGAJAR',teacherId:a.profileId}})
 if(config.url==='/auth/me')return ok({id:id(800),name:'Pengajar Fixture',role:'PENGAJAR',isActive:true,teacher:{id:a.profileId,teacherCode:'PGJ-FIXTURE'}})
 if(config.method!=='get'||!config.url.startsWith('/schedules'))throw Error('Forbidden fixture endpoint '+config.url)
 a.active++;a.peak=Math.max(a.peak,a.active)
 try{
 if(a.mode==='hold')await new Promise((resolve,reject)=>{a.releases.push(resolve);config.signal?.addEventListener('abort',()=>reject({code:'ERR_CANCELED'}),{once:true});if(config.signal?.aborted)reject({code:'ERR_CANCELED'})})
 await new Promise(resolve=>setTimeout(resolve,10))
 if(a.mode==='listError'&&config.url==='/schedules')throw {config,code:'ERR_NETWORK',request:{}}
 let records=a.mode==='empty'?[]:a.mode==='many'?Array.from({length:61},(_,n)=>make(n+1)):normal
 if(a.mode==='foreign')records=records.map(row=>({...row,teacherId:id(9999),teacher:{id:id(9999),user:{name:'Other'}}}))
 if(config.url==='/schedules')return ok(records.filter(row=>Date.parse(row.startsAt)>=Date.parse(config.params.from)&&(!config.params.to||Date.parse(row.startsAt)<=Date.parse(config.params.to))))
 if(a.mode==='partial'&&config.url.endsWith(id(2)))throw {config,response:{status:500,data:{}}}
 return ok(records.find(row=>row.id===config.url.split('/').at(-1)))
 }finally{a.active--}
 }
 })()`)
 await login()
 assert.equal(await evaluate('document.activeElement.tagName'),'H1')
 assert.equal(await evaluate('document.querySelector(".teacher-count").textContent'),'Jadwal Hari Ini: 3 Sesi')
 assert.equal(await evaluate(section+'.querySelectorAll("article").length'),3)
 assert.ok(await evaluate('!'+section+'.textContent.includes("Siswa Fixture 3")'))
 assert.ok(await evaluate(section+'.textContent.includes("Pintu samping")'))
 await until('document.querySelector("#teacher-upcoming-title").closest("section").querySelectorAll("article").length===8')
 await evaluate('document.querySelector("#teacher-upcoming-title").closest("section").querySelector(".teacher-more button").click()')
 await until('document.querySelector("#teacher-upcoming-title").closest("section").querySelectorAll("article").length===10')
 assert.equal(await evaluate('window.teacherFixture.spoken.length'),0)
 await click('.teacher-listen');await until('document.querySelector(".teacher-listen").textContent.includes("Hentikan")')
 assert.ok(await evaluate('window.teacherFixture.spoken[0].lang==="id-ID"&&window.teacherFixture.spoken[0].text.includes("3 sesi les")&&window.teacherFixture.spoken[0].text.includes("Siswa Fixture 1, Siswa Fixture 2")&&!window.teacherFixture.spoken[0].text.includes("Siswa Fixture 3")'))
 assert.equal(await evaluate('document.querySelector(".sr-only[aria-live]").getAttribute("aria-live")'),'off')
 await click('.teacher-listen');await until('document.querySelector(".teacher-listen").textContent.includes("Dengarkan")')
 await click('.teacher-listen');await evaluate('window.teacherFixture.spoken.at(-1).onend()');await until('document.querySelector(".teacher-listen").textContent.includes("Dengarkan")')
 await click('.teacher-listen');await evaluate('window.teacherFixture.spoken.at(-1).onerror({error:"not-allowed"})');await until('document.querySelector(".teacher-help[role=status]").textContent.includes("tidak mengizinkan")')
 console.log('PASS Teacher login/identity, shared/empty/canceled/Visit sessions, all-future recurrence, incremental details, actual-data id-ID speech stop/end/error and no autoplay')
 await mode('partial');await refresh();assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),true)
 await mode('normal');await refresh();assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),false)
 await mode('many');await refresh();assert.equal(await evaluate('document.querySelector(".teacher-count").textContent'),'Jadwal Hari Ini: 61 Sesi')
 assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),true)
 await evaluate(section+'.querySelector(".teacher-more button").click()');await until(section+'.querySelectorAll("article").length===61')
 assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),false)
 await mode('empty');await refresh();assert.equal(await evaluate('document.querySelector(".teacher-count").textContent'),'Jadwal Hari Ini: 0 Sesi')
 await mode('listError');await refresh();assert.ok(await evaluate('document.querySelector(".teacher-count").textContent.includes("—")'))
 assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),true)
 await mode('foreign');await evaluate(section+'.querySelector(".teacher-retry").click()');await until(section+'.textContent.includes("Identitas pengajar")')
 await mode('normal');await evaluate(section+'.querySelector(".teacher-retry").click()');await until('document.querySelector(".teacher-listen").disabled===false')
 console.log('PASS incomplete/limited/empty/error/retry, 61-slot explicit count with disabled partial speech, foreign response rejected, no fake zeros')
 const ax=await p.send('Accessibility.getFullAXTree')
 for(const label of ['Dashboard Pengajar','Ringkasan Jadwal','Daftar Jadwal Les Hari Ini','Jadwal Les Mendatang'])assert.ok(ax.nodes.some(n=>!n.ignored&&n.role?.value==='heading'&&n.name?.value===label))
 assert.ok(await evaluate('(()=>{const ids=[...document.querySelectorAll("[id]")].map(e=>e.id);return ids.length===new Set(ids).size})()'))
 await evaluate('document.querySelector("h1").focus()');await key('Tab',9)
 assert.ok(await evaluate('document.activeElement.classList.contains("teacher-listen")'))
 assert.ok(await evaluate('getComputedStyle(document.activeElement).outlineStyle!=="none"'))
 await key('Enter',13);await until('document.querySelector(".teacher-listen").textContent.includes("Hentikan")')
 await key(' ',32);await until('document.querySelector(".teacher-listen").textContent.includes("Dengarkan")')
 for(const[width,height]of[[320,568],[375,667],[390,844],[430,932],[768,1024],[1024,768],[1440,900]]){
 await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<768})
 await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
 if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-teacher-api-'+width+'.png',Buffer.from(shot.data,'base64'))}
 }
 await p.send('Emulation.setDeviceMetricsOverride',{width:720,height:450,deviceScaleFactor:1,mobile:false})
 await p.send('Emulation.setPageScaleFactor',{pageScaleFactor:2})
 assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
 await p.send('Emulation.setPageScaleFactor',{pageScaleFactor:1})
 await evaluate('document.documentElement.style.fontSize="200%"');assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));await evaluate('document.documentElement.style.fontSize=""')
 console.log('PASS AX headings, semantic cards, unique IDs, keyboard/focus, seven viewports, 200% page-scale and narrow-layout reflow')
 await mode('hold');await click('[aria-label="Muat ulang jadwal hari ini"]');await until('window.teacherFixture.releases.length>0')
 await click('.teacher-logout');await until('location.pathname==="/login"');assert.equal(await evaluate('document.activeElement.id'),'login-heading')
 await evaluate('window.teacherFixture.mode="empty";window.teacherFixture.profileId="99000000-0000-4000-8000-000000009999";window.teacherFixture.releases.splice(0).forEach(fn=>fn())')
 await login();assert.equal(await evaluate('document.querySelector(".teacher-count").textContent'),'Jadwal Hari Ini: 0 Sesi')
 assert.ok(await evaluate('!document.querySelector(".teacher-page").textContent.includes("Siswa Fixture 1")'))
 await click('.teacher-logout');await until('location.pathname==="/login"')
 await evaluate('history.pushState({},"","/pengajar/dashboard");dispatchEvent(new PopStateEvent("popstate"))');await until('location.pathname==="/login"')
 assert.ok(await evaluate('window.teacherFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login")'))
 assert.ok(await evaluate('window.teacherFixture.peak<=3'))
 console.log('PASS cancellation/stale replies, logout focus, cache isolation on another Teacher login, protected route; no Admin/master/notification/AI requests or real mutations')
}finally{await p.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Jakarta'}).catch(()=>{});await p.send('Emulation.setPageScaleFactor',{pageScaleFactor:1}).catch(()=>{});await evaluate('if(window.teacherFixture){window.teacherFixture.api.defaults.adapter=window.teacherFixture.original;window.teacherFixture.api.defaults.baseURL=window.teacherFixture.originalBase;delete window.teacherFixture}').catch(()=>{});p.close()}
