import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p = await browserPage()
const until = expression => p.until('Boolean('+expression+')')
const click = selector => p.evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`)
const fill = (selector,value) => p.evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`)
const key = async (name,code) => {await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:name,code:name,windowsVirtualKeyCode:code});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:name,code:name,windowsVirtualKeyCode:code})}
const route = async path => {await p.evaluate(`history.pushState({},'',${JSON.stringify(path)});dispatchEvent(new PopStateEvent('popstate'))`);await until(`location.pathname===${JSON.stringify(path)}`)}
const remount = async () => {await route('/admin/data-studio');await until('!!document.querySelector(".studio-table")');await route('/admin/dashboard');await until('!!document.querySelector(".calendar-grid")')}
const set = expression => p.evaluate('(Object.assign(window.dashboardFixture,'+expression+'),true)')
const value = label => p.evaluate(`document.querySelector('article[aria-label^="${label}:"]').querySelector('strong').textContent`)
try {
  await p.send('Page.navigate',{url:'http://localhost:5173/login'});await until('!!document.querySelector("#username")')
  await p.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
  await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
  await p.evaluate(`(async()=>{
    const {api}=await import('/src/services/api.js')
    const {scheduleDate,shiftScheduleDate}=await import('/src/utils/scheduleDates.js')
    const {currentDashboardInterval,shiftDashboardMonth}=await import('/src/utils/dashboardApi.js')
    const id=n=>'97000000-0000-4000-8000-'+String(n).padStart(12,'0'),today=scheduleDate(),month=today.slice(0,7),next=shiftDashboardMonth(month,1)
    const instrument={id:id(90),name:'Piano Fixture',isActive:true}
    const studio={id:id(91),name:'Studio Fixture',isActive:true,branchId:id(92),address:'Alamat Studio Fixture',maxCapacity:8}
    const teacher={id:id(93),user:{name:'Pengajar Fixture'}}
    const enroll=(slot,student,status='MENUNGGU')=>({id:id(slot*100+student),scheduleId:id(slot),studentId:id(10000+student),student:{id:id(10000+student),name:'Siswa Fixture '+student},confirmationStatus:status})
    const make=(n,date=today,extra={})=>({id:id(n),startsAt:date+'T08:00:00+08:00',endsAt:date+'T09:00:00+08:00',updatedAt:today+'T00:00:00+08:00',status:'DIBUKA',capacity:5,teacherId:teacher.id,teacher,instrumentId:instrument.id,instrument,studioId:studio.id,studio,locationType:'STUDIO',_count:{enrollments:2},enrollments:[enroll(n,1),enroll(n,2),enroll(n,3,'DIBATALKAN')],...extra})
    const normal=[make(1),make(2,today,{startsAt:today+'T10:00:00+08:00',endsAt:today+'T11:00:00+08:00',locationType:'VISIT',studioId:null,studio:null,visitAddress:'Alamat Visit Fixture',enrollments:[enroll(2,1)],_count:{enrollments:1}}),make(3,today,{startsAt:today+'T12:00:00+08:00',endsAt:today+'T13:00:00+08:00',enrollments:[],_count:{enrollments:0}}),make(4,today,{status:'DIBATALKAN'}),make(5,next+'-15',{recurringScheduleId:id(99)}),make(6,shiftScheduleDate(next+'-15',7),{recurringScheduleId:id(99)})]
    const a=window.dashboardFixture={api,original:api.defaults.adapter,originalBase:api.defaults.baseURL,id,today,month,next,interval:currentDashboardInterval(),normal,make,mode:'normal',calls:[],fail:'',capacityMode:'available',holdDate:'',holdMonth:'',releases:[],active:0,peak:0}
    api.defaults.baseURL='https://sunar-fixture.invalid/api'
    api.defaults.adapter=async config=>{
      a.calls.push({url:config.url,method:config.method,params:config.params})
      if(config.method!=='get'&&config.url!=='/auth/login')throw Error('Unexpected mutation blocked')
      const ok=(data,meta)=>({config,status:200,headers:{},data:{success:true,data,...(meta?{meta}: {})}})
      if(config.url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:{id:id(999),role:'ADMIN'}})
      if(config.url==='/auth/me')return ok({id:id(999),name:'Admin Fixture',role:'ADMIN',isActive:true})
      a.active++;a.peak=Math.max(a.peak,a.active)
      try {
        if(config.url==='/schedules'&&((a.holdDate&&config.params?.from?.startsWith(a.holdDate)&&config.params?.to?.startsWith(a.holdDate))||(a.holdMonth&&config.params?.from?.startsWith(a.holdMonth)&&config.params?.to?.slice(0,7)===a.holdMonth)))await new Promise((resolve,reject)=>{a.releases.push(resolve);if(config.signal?.aborted)reject({code:'ERR_CANCELED'});config.signal?.addEventListener('abort',()=>reject({code:'ERR_CANCELED'}),{once:true})})
        await new Promise(resolve=>setTimeout(resolve,20))
        if(a.fail&&config.url===a.fail)throw {config,request:{},response:{status:a.failStatus||500,data:{}}}
        const records=a.mode==='limit'?[...Array.from({length:61},(_,n)=>make(n+1)),...normal.slice(4)]:a.mode==='empty'?[]:normal
        if(config.url==='/schedules')return ok(records.filter(row=>Date.parse(row.startsAt)>=Date.parse(config.params.from)&&(!config.params.to||Date.parse(row.startsAt)<=Date.parse(config.params.to))))
        if(config.url.startsWith('/schedules/')){if(a.mode==='partial'&&config.url.endsWith(id(2)))throw {config,response:{status:500,data:{}}};return ok(records.find(row=>row.id===config.url.split('/').at(-1)))}
        if(config.url==='/notifications'){
          const statuses=['TERJADWAL','DIPROSES','TERKIRIM','GAGAL']
          const summary=a.mode==='empty'?{TERJADWAL:0,DIPROSES:0,TERKIRIM:0,GAGAL:0}:{TERJADWAL:120,DIPROSES:2,TERKIRIM:3,GAGAL:4}
          return ok(a.mode==='empty'?[]:Array.from({length:100},(_,n)=>({id:id(20000+n),type:config.params.type,status:statuses[n<4?n:0],recipient:['SISWA','WALI','PENGAJAR'][n%3],scheduledAt:today+'T08:00:00+08:00',createdAt:today+'T00:00:00+08:00',sentAt:null,enrollment:{student:{name:'Siswa Fixture',guardian:{name:'Wali Fixture'}}}})),{summary})
        }
        if(config.url==='/capacity/studios'){const [h,m]=config.params.startTime.split(':').map(Number),end=(h*60+m+30)%1440,used=a.capacityMode==='full'?8:a.capacityMode==='near'?7:0;return ok({...config.params,endTime:String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0'),studios:[{studioId:studio.id,name:studio.name,capacity:8,used,remaining:8-used,isFull:used===8}]})}
        if(config.url==='/students')return ok([1,2,4].map(n=>({id:id(10000+n),name:'Siswa Fixture '+n,status:'AKTIF',whatsapp:'6281200000001',guardianId:null,guardian:null,instruments:[{isPrimary:true,instrument}]})))
        if(config.url==='/teachers')return ok([{...teacher,teacherCode:'PGJ-FIXTURE',whatsapp:'6281200000001',isActive:true,user:{...teacher.user,id:id(94),isActive:true},instruments:[{instrument}],studios:[{studio}]}])
        if(config.url==='/instruments')return ok([instrument])
        if(config.url==='/studios')return ok([studio])
        if(config.url==='/branches')return ok([{id:id(92),name:'Cabang Fixture',isActive:true}])
        throw Error('Unexpected endpoint '+config.url)
      }finally{a.active--}
    }
  })()`)
  await fill('#username','fixture');await fill('#password','fixture');await click('button[type=submit]')
  await until('location.pathname==="/admin/dashboard"')
  await until('document.querySelector(\'article[aria-label="Total Murid Hari Ini: 2"]\')')
  assert.equal(await value('Jadwal Hari Ini'),'3');assert.equal(await value('Jadwal Mendatang'),'2')
  assert.equal(await p.evaluate('document.querySelectorAll(".admin-stat .dashboard-meta").length'),0)
  assert.equal(await p.evaluate('[...document.querySelectorAll(".admin-stat")].every(card=>card.getBoundingClientRect().height<170)'),true)
  assert.ok(await p.evaluate('!document.querySelector(".schedule-card").textContent.includes("baris yang berhasil dimuat")'))
  assert.equal(await p.evaluate('document.querySelectorAll(".schedule-table tbody tr").length'),4)
  assert.ok(await p.evaluate('document.querySelector(".schedule-table").textContent.includes("Visit - Alamat Visit Fixture")'))
  assert.ok(await p.evaluate('document.querySelector(".schedule-table").textContent.includes("Belum ada siswa terdaftar")'))
  await until('document.querySelector(".reminder-list")?.textContent.includes("Diproses")')
  assert.ok(await p.evaluate('document.querySelector(".reminder-list").parentElement.textContent.includes("129")'))
  assert.equal(await p.evaluate('window.dashboardFixture.peak<=3'),true)
  assert.equal(await p.evaluate('document.querySelector("#dashboard-slot").value===window.dashboardFixture.interval'),true)
  const before=await p.evaluate('window.dashboardFixture.calls.filter(c=>c.url.startsWith("/schedules/")).length')
  await click('button[aria-label="Bulan berikutnya"]');await until('document.querySelector(".calendar-grid button.has-schedule")')
  assert.equal(await p.evaluate('window.dashboardFixture.calls.filter(c=>c.url.startsWith("/schedules/")).length'),before)
  console.log('PASS mock login/navigation, unique daily counts, four enrollment rows, shared/empty/canceled/Visit slots, concrete future recurrence, >100 summary, all delivery statuses and metadata-only month navigation')
  await click('.instrument-filters button:nth-of-type(2)')
  await click('.calendar-grid button.has-schedule')
  await until('document.querySelector(".schedule-table")?.textContent.includes("Siswa Fixture 1")')
  assert.equal(await p.evaluate('document.querySelector(".instrument-filters button:nth-of-type(2)").getAttribute("aria-pressed")'), 'true')
  await click('.schedule-days button:first-child')
  await until('document.querySelector(".schedule-table")?.textContent.includes("Visit - Alamat Visit Fixture")')
  console.log('PASS calendar date selection and instrument filter preserved together')

  // UX writing regression: interact with real controls; all API data remains mocked.
  await route('/admin/jadwal-les');await until('document.querySelector(".lesson-table")')
  assert.equal(await p.evaluate('document.querySelector("label[for=schedule-period-date]").textContent'),'Pilih Tanggal')
  assert.equal(await p.evaluate('[...document.querySelectorAll(".schedule-period-controls button")].some(b=>b.textContent==="Muat Ulang")'),true)
  assert.equal(await p.evaluate('document.querySelectorAll(".lesson-management > p.schedule-api-notice").length'),0)
  const expectedPeriod=await p.evaluate('(async()=>{const d=await import("/src/utils/scheduleDates.js");const u=await import("/src/utils/schedulePresentation.js");const r=d.scheduleRange(window.dashboardFixture.today);return u.formatSchedulePeriod(r.first,r.last)+" (WITA)"})()')
  assert.equal(await p.evaluate('document.querySelector(".schedule-api-scope").textContent'),expectedPeriod)
  await click('.lesson-add-button');await until('document.querySelector("#new-schedule-studentId")&&!document.querySelector("#new-schedule-studentId").disabled')
  const choose=async(selector,value)=>{await click(selector);if(!await p.evaluate('!!document.querySelector("[role=option]")')){await p.evaluate('document.querySelector('+JSON.stringify(selector)+').focus()');await key('ArrowDown',40)}await until('!!document.querySelector("[role=option]")');await p.evaluate('[...document.querySelectorAll("[role=option]")].find(el=>el.dataset.value==='+JSON.stringify(value)+').click()');await until('!document.querySelector("[role=option]")')}
  const chooseDate=async(selector,date)=>{await click(selector);await until('document.querySelector(".app-calendar-popup")');const exists=await p.evaluate('[...document.querySelectorAll(".app-calendar-popup [data-date]")].some(el=>el.dataset.date==='+JSON.stringify(date)+')');if(!exists)await click('.app-calendar-popup button[aria-label="Bulan berikutnya"]');await p.evaluate('[...document.querySelectorAll(".app-calendar-popup [data-date]")].find(el=>el.dataset.date==='+JSON.stringify(date)+').click()');await until('!document.querySelector(".app-calendar-popup")')}
  const teacherId=await p.evaluate('window.dashboardFixture.id(93)'),studentId=await p.evaluate('window.dashboardFixture.id(10001)'),studioId=await p.evaluate('window.dashboardFixture.id(91)'),date=await p.evaluate('window.dashboardFixture.today')
  await choose('#new-schedule-studentId',studentId);await choose('#new-schedule-teacherId',teacherId)
  await chooseDate('#new-schedule-date',date);await choose('#new-schedule-durationMinutes','60');await choose('#new-schedule-startTime','08:00');await choose('#new-schedule-location',studioId)
  await until('!document.querySelector("#new-schedule-capacity").disabled')
  assert.equal(await p.evaluate('document.querySelector(".schedule-creation-capacity summary").textContent'),'Lihat rincian kapasitas')
  assert.equal(await p.evaluate('document.querySelector(".schedule-creation-capacity details").open'),false)
  await click('.schedule-creation-capacity summary');assert.equal(await p.evaluate('document.querySelector(".schedule-creation-capacity details").open'),true)
  assert.ok(await p.evaluate('document.querySelector("[role=dialog]").textContent.includes("Ketersediaan dapat berubah")'))
  assert.ok(await p.evaluate('document.querySelector("[role=dialog]").textContent.includes("bukan pemesanan tempat Studio")'))
  assert.equal(await p.evaluate('/\\b(enrollment|UUID|API|response|integrasi|agregasi|POST|GET)\\b/i.test(document.querySelector("[role=dialog]").textContent)'),false)
  await choose('#new-schedule-scheduleType','recurring')
  const untilDate=await p.evaluate('(async()=>{const d=await import("/src/utils/scheduleDates.js");return d.shiftScheduleDate(window.dashboardFixture.today,14)})()')
  await chooseDate('#new-schedule-untilDate',untilDate);await until('!document.querySelector("#new-schedule-capacity").disabled')
  assert.ok(await p.evaluate('document.querySelector("[role=dialog]").textContent.includes("Ketersediaan Studio diperiksa pada seluruh tanggal pertemuan.")'))
  assert.equal(await p.evaluate('/pertemuan ×|rentang waktu =/.test(document.querySelector("[role=dialog]").textContent)'),false)
  await click('.schedule-dialog-close');await until('!document.querySelector("[role=dialog]")')
  assert.equal(await p.evaluate('document.activeElement.classList.contains("lesson-add-button")'),true)
  await click('.lesson-row-actions button[aria-label^="Lihat Detail"]');await until('document.querySelector(".schedule-session-roster")')
  assert.ok(await p.evaluate('document.querySelector("[role=dialog]").textContent.includes("Konfirmasi Siswa")'))
  assert.equal(await p.evaluate('/\\b(enrollment|UUID|API|response|integrasi|agregasi|POST|GET)\\b/i.test(document.querySelector("[role=dialog]").textContent)'),false)
  await p.evaluate('[...document.querySelectorAll("[role=dialog] button")].find(b=>b.textContent==="Tambah Siswa ke Sesi").click()');await until('document.querySelector(".schedule-enrollment-form")')
  assert.ok(await p.evaluate('document.querySelector(".schedule-enrollment-form").textContent.includes("Peserta lain tetap.")'))
  await p.evaluate('[...document.querySelectorAll("[role=dialog] button")].find(b=>b.textContent==="Edit Jadwal").click()');await until('document.querySelector("[role=dialog]")?.textContent.includes("Perubahan berlaku untuk seluruh siswa dalam sesi ini.")')
  await click('.schedule-dialog-close');await until('!document.querySelector("[role=dialog]")')
  await route('/admin/dashboard');await until('document.querySelectorAll(".admin-stat strong")[2]?.textContent==="2"')
  console.log('PASS compact copy, formatted lesson period, no technical page notices, accessible capacity disclosure, recurring help, Detail/shared-student copy and scoped Edit session policy; no schedule mutation')

  const selectInterval=async value=>{await click('#dashboard-slot');await until('!!document.querySelector("[role=option]")');await p.evaluate(`[...document.querySelectorAll('[role=option]')].find(x=>x.dataset.value===${JSON.stringify(value)}).click()`);await until('!document.querySelector("[role=option]")')}
  await set('{capacityMode:"full"}');await selectInterval('23:30');await until('document.querySelector(".capacity-list")?.textContent.includes("Penuh")')
  assert.ok(await p.evaluate('document.querySelector(".capacity-list a").href.includes(window.dashboardFixture.id(91))'))
  assert.ok(await p.evaluate('document.querySelector(".capacity-card").textContent.includes("23:30–00:00")'))
  await click('#dashboard-slot');await key('Escape',27);await until('document.activeElement.id==="dashboard-slot"')
  for(const [width,height]of [[320,568],[375,667],[390,844],[430,932],[768,1024],[1024,768],[1440,900]]){
    await p.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    await p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    assert.ok(await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'No horizontal overflow at '+width)
    if([320,1440].includes(width)){const shot=await p.send('Page.captureScreenshot',{format:'png'});writeFileSync((process.env.TEMP||'/tmp')+'/sunar-dashboard-api-'+width+'.png',Buffer.from(shot.data,'base64'))}
  }
  const ax=await p.send('Accessibility.getFullAXTree')
  for(const name of ['Kalender Jadwal','Jadwal Les','Perlu Perhatian','Riwayat Pengingat','Kapasitas Studio'])assert.ok(ax.nodes.some(node=>!node.ignored&&node.role?.value==='heading'&&node.name?.value===name))
  await p.evaluate('document.querySelector(".schedule-days button").focus()');await key('Tab',9)
  assert.ok(await p.evaluate('document.activeElement.closest(".schedule-days")&&getComputedStyle(document.activeElement).outlineStyle!=="none"'))
  console.log('PASS physical capacity interval/UUID/full state, midnight label, Select Escape/focus restoration, keyboard visible focus, AX headings and seven responsive viewports')
  await set('{mode:"partial"}');await remount();await until('document.querySelector(".schedule-card").textContent.includes("Daftar ini belum lengkap")')
  assert.equal(await value('Total Murid Hari Ini'),'—');assert.equal(await value('Jadwal Hari Ini'),'3')
  await set('{mode:"normal"}');await p.evaluate('[...document.querySelectorAll(".admin-stat button")].find(b=>b.textContent.includes("Muat Ulang")).click()');await until('document.querySelector(\'article[aria-label="Total Murid Hari Ini: 2"]\')')
  await set('{mode:"limit"}');await remount();await until('document.querySelector(".admin-stat-grid").textContent.includes("Jumlah murid belum dapat dipastikan")')
  assert.equal(await value('Total Murid Hari Ini'),'—');assert.equal(await value('Jadwal Hari Ini'),'61')
  await set('{mode:"empty"}');await remount();await until('document.querySelector(\'article[aria-label="Total Murid Hari Ini: 0"]\')')
  assert.equal(await value('Jadwal Hari Ini'),'0');assert.equal(await value('Jadwal Mendatang'),'0')
  assert.ok(await p.evaluate('document.querySelector(".schedule-table").textContent.includes("Belum ada jadwal")'))
  await set('{mode:"normal",fail:"/notifications"}');await remount();await until('!!document.querySelector(".urgent-card [role=alert]")')
  await until('document.querySelector(\'article[aria-label="Total Murid Hari Ini: 2"]\')')
  assert.ok(await p.evaluate('!document.querySelector(".urgent-card").textContent.includes("Belum ada yang perlu diperhatikan")'))
  await set('{fail:""}');await p.evaluate('document.querySelector(".urgent-card .dashboard-retry").click()');await until('document.querySelector(".urgent-card").textContent.includes("Gagal: 4")')
  console.log('PASS partial detail retry, >60-detail unknown total, genuine empty zeros, independent notification error/retry and no false all-clear')
  await remount();await until('document.querySelectorAll(".admin-stat strong")[2]?.textContent==="2"')
  await set('{holdMonth:window.dashboardFixture.next}')
  await click('button[aria-label="Bulan berikutnya"]')
  await until('document.querySelector(".calendar-card").textContent.includes("Memuat indikator")')
  await click('button[aria-label="Bulan berikutnya"]')
  await until('!document.querySelector(".calendar-card").textContent.includes("Memuat indikator")')
  const monthAfter=await p.evaluate('document.querySelector(".calendar-month-nav h3").textContent')
  await set('{holdMonth:""}')
  await p.evaluate('window.dashboardFixture.releases.splice(0).forEach(r=>r())')
  await p.evaluate('new Promise(resolve=>setTimeout(resolve,100))')
  assert.equal(await p.evaluate('document.querySelector(".calendar-month-nav h3").textContent'),monthAfter)
  assert.equal(await p.evaluate('document.querySelectorAll(".calendar-grid .has-schedule").length'),0)
  console.log('PASS rapid calendar month change cancels old metadata and rejects stale indicators without enrollment fanout')
  await set('{holdDate:window.dashboardFixture.today}');await remount()
  await until('document.querySelector(".admin-stat-grid").textContent.includes("Memuat")')
  await click('.schedule-days button:nth-child(2)');await until('document.querySelector(".schedule-table")')
  assert.ok(await p.evaluate('document.querySelector(".schedule-table").textContent.includes("Belum ada jadwal")'))
  await set('{holdDate:""}');await p.evaluate('window.dashboardFixture.releases.splice(0).forEach(r=>r())')
  await until('document.querySelector(\'article[aria-label="Total Murid Hari Ini: 2"]\')')
  assert.ok(await p.evaluate('document.querySelector(".schedule-table").textContent.includes("Belum ada jadwal")'))
  assert.ok(await p.evaluate('window.dashboardFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login")'))
  console.log('PASS cancellation/stale response after changing date during loading; no real mutations or notification processing')
} finally {
  await p.send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Jakarta'}).catch(()=>{})
  await p.evaluate('if(window.dashboardFixture){window.dashboardFixture.api.defaults.adapter=window.dashboardFixture.original;window.dashboardFixture.api.defaults.baseURL=window.dashboardFixture.originalBase;delete window.dashboardFixture}').catch(()=>{})
  p.close()
}
