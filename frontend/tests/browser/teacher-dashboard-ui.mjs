import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p=await browserPage()
const evaluate=x=>p.evaluate(x),until=x=>p.until('Boolean('+x+')')
const click=x=>evaluate('document.querySelector('+JSON.stringify(x)+').click()')
const fill=(s,v)=>evaluate('(()=>{const e=document.querySelector('+JSON.stringify(s)+');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,'+JSON.stringify(v)+');e.dispatchEvent(new Event("input",{bubbles:true}))})()')
const key=async(k,c)=>{await p.send('Page.bringToFront');for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:k,code:k===" "?"Space":k,windowsVirtualKeyCode:c,...(type==='keyDown'&&['Enter',' '].includes(k)?{text:k==='Enter'?'\r':' ',unmodifiedText:k==='Enter'?'\r':' '}:{})})}
const mode=x=>evaluate('window.teacherFixture.mode='+JSON.stringify(x))
const ready=()=>until('document.querySelector("#teacher-today-content") && !document.querySelector("#teacher-today-content").hasAttribute("aria-busy")')
const refresh=async()=>{await click('[aria-label="Muat ulang jadwal hari ini"]');await ready()}
const login=async()=>{await click('input[value="pengajar"]');await fill('#teacherCode','PGJ-FIXTURE');await fill('#pin','000001');await click('button[type=submit]');await until('location.pathname==="/pengajar/dashboard"');await ready()}
const alignedCardValues=`(()=>{const cards=[...document.querySelectorAll('.teacher-lesson')];return cards.length>1&&cards.every(card=>{
 const values=[...card.querySelectorAll('.teacher-detail > dd')].map(cell=>{const text=cell.querySelector('li')||cell;const range=document.createRange();range.selectNodeContents(text);return range.getClientRects()[0]?.left})
 return values.length>=5&&values.every(left=>Number.isFinite(left)&&Math.abs(left-values[0])<1)
 })})()`
const section='document.querySelector("#teacher-today-title").closest("section")'
try {
 await p.send('Page.navigate',{url:'http://localhost:5173/login'});await until('document.querySelector("#username")')
 await p.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
 await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
 await evaluate(`(async()=>{
 const {api}=await import('/src/services/api.js'),d=await import('/src/utils/scheduleDates.js')
 const id=n=>'99000000-0000-4000-8000-'+String(n).padStart(12,'0'),today=d.scheduleDate(),teacherId=id(90)
 const instrument={id:id(91),name:'Piano Fixture'},studio={id:id(92),name:'Studio Fixture'}
 const enroll=(n,s,status='MENUNGGU')=>({id:id(n*100+s),scheduleId:id(n),studentId:id(10000+s),student:{id:id(10000+s),name:n!==1&&s===1?'Alexandra Prameswari Kusumawardani Putri Anggraeni Wicaksana':'Siswa Fixture '+s},confirmationStatus:status})
 const make=(n,date=today,extra={})=>({id:id(n),teacherId,teacher:{id:teacherId,user:{name:'Pengajar Fixture'}},instrumentId:instrument.id,instrument,studioId:studio.id,studio,startsAt:date+'T08:00:00+08:00',endsAt:date+'T09:00:00+08:00',updatedAt:today+'T00:00:00+08:00',status:'DIBUKA',locationType:'STUDIO',capacity:5,_count:{enrollments:2},enrollments:[enroll(n,1),enroll(n,2),enroll(n,3,'DIBATALKAN')],...extra})
 const normal=[make(1),make(2,today,{startsAt:today+'T10:00:00+08:00',endsAt:today+'T11:00:00+08:00',locationType:'VISIT',studioId:null,studio:null,visitAddress:'Alamat Visit Fixture',visitNotes:'Pintu samping',enrollments:[enroll(2,1)],_count:{enrollments:1}}),make(3,today,{enrollments:[],_count:{enrollments:0}}),make(4,today,{status:'DIBATALKAN'}),...Array.from({length:10},(_,n)=>make(n+10,d.shiftScheduleDate(today,1+n*7),{recurringScheduleId:id(999)}))]
 const a=window.teacherFixture={api,original:api.defaults.adapter,originalBase:api.defaults.baseURL,normal,mode:'normal',calls:[],spoken:[],cancels:0,active:0,peak:0,releases:[],profileId:teacherId,voices:[]}
 Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:class{constructor(text){this.text=text}}})
 Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>a.voices,cancel:()=>a.cancels++,speak:u=>a.spoken.push(u)}})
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
 assert.ok(await evaluate('document.querySelector("#teacher-speech-help").textContent.includes("Suara Indonesia belum tersedia")'))
 assert.equal(await evaluate('window.teacherFixture.spoken.length'),0)
 await evaluate('window.teacherFixture.voices=[{lang:"en-US"},{lang:"id-ID"}];window.speechSynthesis.onvoiceschanged()')
 await until('!document.querySelector("#teacher-speech-help").textContent.includes("Suara Indonesia belum tersedia")')
 assert.equal(await evaluate('window.teacherFixture.spoken.length'),0)

 assert.equal(await evaluate('document.querySelector(".teacher-count").textContent'),'Jadwal Hari Ini: 3 Sesi')
 assert.equal(await evaluate(section+'.querySelectorAll("article").length'),3)
 assert.ok(await evaluate('!'+section+'.textContent.includes("Siswa Fixture 3")'))
 assert.ok(await evaluate(section+'.textContent.includes("Pintu samping")'))
 await until('document.querySelector("#teacher-upcoming-title").closest("section").querySelectorAll("article").length===8')
 await evaluate('window.teacherFixture.more=document.querySelector("#teacher-upcoming-content .teacher-more button");window.teacherFixture.more.focus();window.teacherFixture.mode="hold"')
 await key('Enter',13)
 await until('window.teacherFixture.releases.length>0')
 assert.ok(await evaluate('document.activeElement===window.teacherFixture.more&&window.teacherFixture.more.getAttribute("aria-disabled")==="true"'))
 await evaluate('window.teacherFixture.mode="normal";window.teacherFixture.releases.splice(0).forEach(fn=>fn())')
 await until('document.querySelector("#teacher-upcoming-content").querySelectorAll("article").length===10')
 await until('document.activeElement.matches("#teacher-upcoming-content h3[tabindex]")&&document.activeElement.tabIndex===-1&&document.activeElement.textContent==="Mendatang, Jadwal 9"&&!document.querySelector("#teacher-upcoming-content .teacher-more")')
 await key('Tab',9)
 await until('document.activeElement.matches(".teacher-logout")')
 assert.ok(await evaluate('!document.querySelector(".teacher-lesson h3[tabindex]")'))
 assert.equal(await evaluate('window.teacherFixture.spoken.length'),0)
 await click('.teacher-listen');await until('document.querySelector(".teacher-listen").textContent.includes("Hentikan")')
 assert.ok(await evaluate('window.teacherFixture.spoken[0].lang==="id-ID"&&window.teacherFixture.spoken[0].text.includes("3 sesi les")&&window.teacherFixture.spoken[0].text.includes("Siswa Fixture 1, Siswa Fixture 2")&&!window.teacherFixture.spoken[0].text.includes("Siswa Fixture 3")'))
 assert.equal(await evaluate('document.querySelector(".sr-only[aria-live]").getAttribute("aria-live")'),'off')
 await click('.teacher-listen');await until('document.querySelector(".teacher-listen").textContent.includes("Dengarkan")')
 await click('.teacher-listen');await evaluate('window.teacherFixture.spoken.at(-1).onend()');await until('document.querySelector(".teacher-listen").textContent.includes("Dengarkan")')
 await click('.teacher-listen');await evaluate('window.teacherFixture.spoken.at(-1).onerror({error:"not-allowed"})');await until('document.querySelector("#teacher-speech-error").textContent.includes("tidak mengizinkan")')
 console.log('PASS Teacher login/identity, shared/empty/canceled/Visit sessions, all-future recurrence, incremental details, actual-data id-ID speech stop/end/error and no autoplay')

 // Stable refresh controls must preserve identity/focus across every request state.
 await evaluate('window.teacherFixture.focusTrigger=document.querySelector("[aria-label=\\"Muat ulang jadwal hari ini\\"]");window.teacherFixture.focusTrigger.focus();window.teacherFixture.startScroll=scrollY;window.teacherFixture.listCalls=window.teacherFixture.calls.filter(c=>c.url==="/schedules").length;window.teacherFixture.mode="hold";window.teacherFixture.focusTrigger.click();window.teacherFixture.focusTrigger.click();window.teacherFixture.focusTrigger.click()')
 await until('window.teacherFixture.releases.length>0')
 assert.ok(await evaluate('document.activeElement===window.teacherFixture.focusTrigger&&window.teacherFixture.focusTrigger.isConnected&&!window.teacherFixture.focusTrigger.disabled&&window.teacherFixture.focusTrigger.getAttribute("aria-disabled")==="true"'))
 assert.equal(await evaluate('window.teacherFixture.calls.filter(c=>c.url==="/schedules").length-window.teacherFixture.listCalls'),1)
 await evaluate('window.teacherFixture.mode="normal";window.teacherFixture.releases.splice(0).forEach(fn=>fn())');await ready()
 assert.ok(await evaluate('document.activeElement===window.teacherFixture.focusTrigger&&scrollY===window.teacherFixture.startScroll'))
 await mode('hold');await click('[aria-label="Muat ulang jadwal hari ini"]');await until('window.teacherFixture.releases.length>0')
 await evaluate('document.querySelector(".teacher-logout").focus({preventScroll:true});window.teacherFixture.movedScroll=scrollY;window.teacherFixture.mode="normal";window.teacherFixture.releases.splice(0).forEach(fn=>fn())');await ready()
 assert.ok(await evaluate('document.activeElement.classList.contains("teacher-logout")&&scrollY===window.teacherFixture.movedScroll'))
 await evaluate('window.teacherFixture.mode="listError";window.teacherFixture.focusTrigger.focus();window.teacherFixture.focusTrigger.click()');await ready()
 assert.ok(await evaluate('document.activeElement===window.teacherFixture.focusTrigger&&window.teacherFixture.focusTrigger.getAttribute("aria-label")==="Coba lagi memuat jadwal hari ini"'))
 await mode('normal');await click('[aria-label="Coba lagi memuat jadwal hari ini"]');await ready()
 assert.ok(await evaluate('document.activeElement===window.teacherFixture.focusTrigger'))
 await mode('partial');await refresh()
 assert.equal(await evaluate(section+'.querySelectorAll(".teacher-retry").length'),1)
 assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),true)
 await mode('normal');await refresh()
 // Voice discovery changes availability only. Speech and SR summaries never replay.
 await click('.teacher-listen');await until('document.querySelector(".teacher-listen").textContent.includes("Hentikan")')
 await click('[aria-label="Muat ulang jadwal mendatang"]')
 await until('document.querySelector("#teacher-upcoming-content")&&!document.querySelector("#teacher-upcoming-content").hasAttribute("aria-busy")')
 await click('.teacher-listen');await until('document.querySelector(".teacher-listen").textContent.includes("Dengarkan")')
 assert.ok(await evaluate('[...document.querySelectorAll(".sr-only[aria-live]")].every(e=>e.textContent==="")'))
 assert.equal(await evaluate('document.querySelector(".teacher-brand img").getAttribute("alt")'),'')
 assert.ok(await evaluate('[...document.querySelectorAll("article.teacher-lesson")].every(e=>!e.hasAttribute("aria-labelledby"))'))
 assert.ok(await evaluate('[...document.querySelectorAll("#teacher-today-content h3")].every(e=>e.textContent.startsWith("Hari ini, "))&&[...document.querySelectorAll("#teacher-upcoming-content h3")].every(e=>e.textContent.startsWith("Mendatang, "))'))
 console.log('PASS stable focus on refresh/loading/error/partial/success, rapid-click guard, no scroll stealing, unique retry names, no replayed live speech and contextual semantic cards')
 await mode('partial');await refresh();assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),true)
 await mode('normal');await refresh();assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),false)
 await mode('many');await refresh();assert.equal(await evaluate('document.querySelector(".teacher-count").textContent'),'Jadwal Hari Ini: 61 Sesi')
 assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),true)
 await evaluate('window.teacherFixture.more=document.querySelector("#teacher-today-content .teacher-more button");window.teacherFixture.more.focus();window.teacherFixture.mode="hold"')
 await key('Enter',13)
 await until('window.teacherFixture.releases.length>0')
 assert.ok(await evaluate('document.activeElement===window.teacherFixture.more&&window.teacherFixture.more.getAttribute("aria-disabled")==="true"'))
 await key('Tab',9)
 await until('document.activeElement.matches("#teacher-upcoming-title + button")')
 await evaluate('window.teacherFixture.mode="many";window.teacherFixture.releases.splice(0).forEach(fn=>fn())')
 await until(section+'.querySelectorAll("article").length===61')
 assert.ok(await evaluate('document.activeElement.matches("#teacher-upcoming-title + button")'))
 console.log('PASS load more retains focus while loading, moves to the first new heading, and respects focus moved by the user')
 assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),false)
 await mode('empty');await refresh();assert.equal(await evaluate('document.querySelector(".teacher-count").textContent'),'Jadwal Hari Ini: 0 Sesi')
 await mode('listError');await refresh();assert.ok(await evaluate('document.querySelector(".teacher-count").textContent.includes("—")'))
 assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),true)
 await mode('foreign');await evaluate(section+'.querySelector(".teacher-retry").click()');await until(section+'.textContent.includes("Identitas pengajar")')
 await mode('normal');await evaluate(section+'.querySelector(".teacher-retry").click()');await until('document.querySelector(".teacher-listen").disabled===false')
 console.log('PASS incomplete/limited/empty/error/retry, 61-slot explicit count with disabled partial speech, foreign response rejected, no fake zeros')
 const ax=await p.send('Accessibility.getFullAXTree')

 await evaluate('document.querySelector("h1").focus()')
 for(const type of ['keyDown','keyUp'])await p.send('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8})
 assert.ok(await evaluate('document.activeElement.classList.contains("teacher-skip")&&document.activeElement.getBoundingClientRect().top>=0'))
 await key('Enter',13);await until('document.activeElement.id==="teacher-main"')
 assert.ok(ax.nodes.some(n=>!n.ignored&&n.role?.value==='heading'&&n.name?.value==='Hari ini, Jadwal 1'))
 assert.ok(ax.nodes.some(n=>!n.ignored&&n.role?.value==='heading'&&n.name?.value==='Mendatang, Jadwal 1'))
 assert.ok(!ax.nodes.some(n=>!n.ignored&&n.role?.value==='article'&&n.name?.value))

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
 assert.ok(await evaluate(alignedCardValues), 'Equal value columns at '+width)
 assert.ok(await evaluate('[...document.querySelectorAll(".teacher-page button")].every(e=>e.getBoundingClientRect().height>=48&&e.getBoundingClientRect().width>=48)'))
 if(width<768)assert.ok(await evaluate('[...document.querySelectorAll(".teacher-section-heading")].every(e=>e.querySelector("button").getBoundingClientRect().top>=e.querySelector("h2").getBoundingClientRect().bottom)'))
 if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-teacher-api-'+width+'.png',Buffer.from(shot.data,'base64'))}
 }
 await p.send('Emulation.setDeviceMetricsOverride',{width:720,height:450,deviceScaleFactor:1,mobile:false})
 await p.send('Emulation.setPageScaleFactor',{pageScaleFactor:2})
 assert.ok(await evaluate(alignedCardValues), 'Equal value columns at 200% page scale')
 assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
 await p.send('Emulation.setPageScaleFactor',{pageScaleFactor:1})
 await evaluate('document.documentElement.style.fontSize="200%"');assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));await evaluate('document.documentElement.style.fontSize=""')

 for(const width of [320,430,768,1440]){
  await p.send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false})
  await evaluate('document.documentElement.style.fontSize="200%";new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'200% text reflow '+width)
  assert.ok(await evaluate(alignedCardValues),'Equal value columns at 200% text and '+width)
  assert.ok(await evaluate('[...document.querySelectorAll(".teacher-page button")].every(e=>e.getBoundingClientRect().height>=48&&e.getBoundingClientRect().width>=48)'))
  await evaluate('document.documentElement.style.fontSize=""')
 }
 await p.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
 assert.ok(await evaluate(`(()=>{const names=[...document.querySelectorAll('.teacher-students li')];const long=names.filter(e=>e.textContent.startsWith('Alexandra'));return names.some(e=>e.textContent==='Siswa Fixture 1')&&names.some(e=>e.parentElement.children.length>1)&&long.length>1&&long.every(e=>{const range=document.createRange();range.selectNodeContents(e);return range.getClientRects().length>1&&getComputedStyle(e).textOverflow!=='ellipsis'})})()`),'Short, long and shared names remain visible and wrap')
 let insetsSupported=true
 try{await p.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:44,bottom:34,left:0,right:0}})}catch(error){if(/wasn't found|not found|not supported/i.test(error.message))insetsSupported=false;else throw error}
 if(insetsSupported){
  assert.ok(await evaluate('(()=>{const s=getComputedStyle(document.querySelector(".teacher-page"));return parseFloat(s.paddingTop)===44&&parseFloat(s.paddingBottom)===34})()'),'Safe area uses maximum, not double padding')
  await evaluate('document.querySelector(".teacher-listen").focus({preventScroll:true});document.querySelector(".teacher-logout").focus();new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  assert.ok(await evaluate('(()=>{const r=document.querySelector(".teacher-logout").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()'))
  await p.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0,left:0,right:0}})
  console.log('PASS emulated 44px/34px safe-area insets, no double padding and reachable logout (not physical Safari)')
 }else console.log('SKIP safe-area override unsupported by this Chromium; physical iOS still required')

 console.log('PASS AX headings, semantic cards, unique IDs, keyboard/focus, seven viewports, 200% page-scale and narrow-layout reflow')
 await mode('hold');await click('[aria-label="Muat ulang jadwal hari ini"]');await until('window.teacherFixture.releases.length>0')
 await click('.teacher-logout');await until('location.pathname==="/login"');await until('document.activeElement.id==="login-heading"');assert.equal(await evaluate('document.activeElement.id'),'login-heading')
 await evaluate('window.teacherFixture.mode="empty";window.teacherFixture.profileId="99000000-0000-4000-8000-000000009999";window.teacherFixture.releases.splice(0).forEach(fn=>fn())')
 await login();assert.equal(await evaluate('document.querySelector(".teacher-count").textContent'),'Jadwal Hari Ini: 0 Sesi')
 assert.ok(await evaluate('!document.querySelector(".teacher-page").textContent.includes("Siswa Fixture 1")'))
 await click('.teacher-logout');await until('location.pathname==="/login"')

 await evaluate('window.teacherFixture.savedCtor=window.SpeechSynthesisUtterance;Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:undefined});void 0')
 await login();assert.equal(await evaluate('document.querySelector(".teacher-listen").disabled'),true)
 assert.ok(await evaluate('document.querySelector("#teacher-speech-help").textContent.includes("belum mendukung")'))
 await click('.teacher-logout');await until('location.pathname==="/login"')
 await evaluate('Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:window.teacherFixture.savedCtor});void 0')
 console.log('PASS unsupported-speech UI preserves text access and logout')
 await evaluate('history.pushState({},"","/pengajar/dashboard");dispatchEvent(new PopStateEvent("popstate"))');await until('location.pathname==="/login"')
 assert.ok(await evaluate('window.teacherFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login")'))
 assert.ok(await evaluate('window.teacherFixture.peak<=3'))
 console.log('PASS cancellation/stale replies, logout focus, cache isolation on another Teacher login, protected route; no Admin/master/notification/AI requests or real mutations')
}finally{await p.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,bottom:0,left:0,right:0}}).catch(()=>{});await p.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Jakarta'}).catch(()=>{});await p.send('Emulation.setPageScaleFactor',{pageScaleFactor:1}).catch(()=>{});await evaluate('if(window.teacherFixture){window.teacherFixture.api.defaults.adapter=window.teacherFixture.original;window.teacherFixture.api.defaults.baseURL=window.teacherFixture.originalBase;delete window.teacherFixture}').catch(()=>{});p.close()}
