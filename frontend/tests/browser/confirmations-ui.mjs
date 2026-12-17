import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p = await browserPage(), ev = expression => p.evaluate(expression), until = expression => p.until('Boolean(' + expression + ')')
const click = selector => ev('document.querySelector(' + JSON.stringify(selector) + ').click()')
const fill = (selector, value) => ev('(()=>{const el=document.querySelector(' + JSON.stringify(selector) + ');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,' + JSON.stringify(value) + ');el.dispatchEvent(new Event("input",{bubbles:true}))})()')
const choose = async (selector, value) => {
  await click(selector); await until('document.querySelector("[role=option]")')
  await ev('[...document.querySelectorAll("[role=option]")].find(el=>el.dataset.value===' + JSON.stringify(value) + ').click()')
  await until('!document.querySelector("[role=option]")')
}
const key = async (name, code) => { await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code }) }
const set = expression => ev('Object.assign(window.confirmationFixture,' + expression + ')')
const refresh = async () => { await click('#confirmation-refresh'); await until('document.querySelector(".confirmation-table")') }
try {
  await p.send('Page.navigate', { url: 'http://localhost:5173/login' })
  await until('document.querySelector("#username")')
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false })
  await p.send('Emulation.setTimezoneOverride', { timezoneId: 'America/Los_Angeles' })
  await ev(`(async()=>{
    const {api}=await import('/src/services/api.js'),{scheduleDate,shiftScheduleDate}=await import('/src/utils/scheduleDates.js')
    const id=n=>'b8000000-0000-4000-8000-'+String(n).padStart(12,'0'),today=scheduleDate()
    const teacher={id:id(900),user:{id:id(901),name:'Pengajar Fixture',isActive:true},teacherCode:'PGJ-FIXTURE',whatsapp:'6281200000001',isActive:true,instruments:[],studios:[]}
    const a=window.confirmationFixture={api,original:api.defaults.adapter,originalBase:api.defaults.baseURL,today,shiftScheduleDate,mode:'normal',fail:'',holdType:'',holdSearch:'',releases:[],calls:[],active:0,peak:0}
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
        if(config.url==='/instruments')return ok([])
        if(config.url==='/schedules')return ok([])
        if(config.url==='/capacity/studios')return ok({date:config.params.date,startTime:config.params.startTime,endTime:'09:00',studios:[]})
        if(config.url!=='/notifications')throw Error('Unexpected endpoint '+config.url)
        const {type,status,recipient,search,from,to}=config.params
        if(a.holdType===type&&a.holdType||a.holdSearch===search&&a.holdSearch)await new Promise((resolve,reject)=>{a.releases.push(resolve);if(config.signal?.aborted)reject({code:'ERR_CANCELED'});config.signal?.addEventListener('abort',()=>reject({code:'ERR_CANCELED'}),{once:true})})
        if(a.fail==='all'||a.fail===type)throw {config,response:{status:a.mode==='unauthorized'?401:500,data:{}}}
        if(type==='PENGINGAT')return ok([],{summary:{TERJADWAL:0,DIPROSES:0,TERKIRIM:0,GAGAL:0}})
        let rows=Array.from({length:a.mode==='large'?129:12},(_,n)=>{
          const state=a.mode==='large'?(n<120?'TERJADWAL':n<122?'DIPROSES':n<125?'TERKIRIM':'GAGAL'):['TERJADWAL','DIPROSES','TERKIRIM','GAGAL'][n%4]
          return {id:id((type==='KONFIRMASI'?1000:2000)+n),type,status:state,recipient:['WALI','SISWA','PENGAJAR'][n%3],channel:['IN_APP','WHATSAPP','EMAIL'][n%3],scheduleId:id(700+n),
            scheduledAt:today+'T08:'+String(n%60).padStart(2,'0')+':00+08:00',createdAt:today+'T00:00:00+08:00',sentAt:state==='TERKIRIM'?today+'T09:00:00+08:00':null,
            schedule:{id:id(700+n),teacherId:teacher.id,teacher:{id:teacher.id,teacherCode:teacher.teacherCode},startsAt:today+'T10:00:00+08:00',endsAt:today+'T11:00:00+08:00',status:n===0?'DIBATALKAN':'DIBUKA',locationType:n===1?'VISIT':'STUDIO',visitAddress:'Alamat Visit Fixture',instrument:{name:'Piano'},studio:{name:'Studio Fixture'}},
            enrollment:{confirmationStatus:n===1?'DIBATALKAN':'MENUNGGU',student:{name:'Siswa Fixture '+n,guardian:{name:'Wali Fixture'}}},message:'NOT_RETAINED',targetPhone:'NOT_RETAINED'}
        })
        if(a.mode==='old-failure'&&type==='KONFIRMASI')rows.unshift({...rows[0],id:id(9999),status:'GAGAL',scheduledAt:shiftScheduleDate(today,-14)+'T08:00:00+08:00',enrollment:{student:{name:'Siswa Gagal Lama'}}})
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
  await fill('#username', 'fixture'); await fill('#password', 'fixture'); await click('button[type=submit]')
  await until('location.pathname==="/admin/dashboard"')
  await ev('history.pushState({},"","/admin/konfirmasi-jadwal");dispatchEvent(new PopStateEvent("popstate"))')
  await until('document.querySelector(".confirmation-table tbody tr")')
  assert.equal(await ev('document.querySelectorAll(".confirmation-table tbody tr").length'), 10)
  for (const text of ['Wali Fixture', 'Pengajar Fixture', 'Kanal: Internal', 'Kanal: WhatsApp', 'Kanal: Email', 'Status sesi: Dibatalkan', 'Konfirmasi siswa: Menunggu jawaban', 'Pendaftaran dibatalkan', 'WITA']) assert.ok(await ev('document.querySelector(".confirmation-table").textContent.includes(' + JSON.stringify(text) + ')'), text)
  assert.ok(await ev('!document.querySelector(".confirmation-page").textContent.includes("simulasi")'))
  await click('.confirmation-footer button[aria-label="Next, halaman berikutnya"]'); await until('document.querySelector(".confirmation-footer").textContent.includes("11–20")')
  await fill('#confirmation-search', 'Siswa Fixture 7'); await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 2 pesan")')
  await fill('#confirmation-search', 'tidak ada'); await until('document.querySelector(".confirmation-empty")')
  assert.ok(await ev('document.querySelector(".confirmation-empty").textContent.includes("Belum ada")'))
  await fill('#confirmation-search', ''); await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 24 pesan")')
  assert.ok(await ev('document.querySelector("#confirmation-period").textContent.includes("7 Hari Terakhir")'))
  assert.ok(await ev('window.confirmationFixture.calls.some(c=>c.params?.type==="KONFIRMASI"&&c.params.from===window.confirmationFixture.shiftScheduleDate(window.confirmationFixture.today,-6)+"T00:00:00+08:00"&&c.params.to===window.confirmationFixture.today+"T23:59:59.999+08:00")'))
  await set('{mode:"old-failure"}')
  await choose('#confirmation-status', 'GAGAL')
  await until('document.querySelector(".confirmation-table")?.textContent.includes("Siswa Gagal Lama")')
  assert.ok(await ev('document.querySelector("#confirmation-period").textContent.includes("Semua Periode")'))
  assert.ok(await ev('window.confirmationFixture.calls.some(c=>c.params?.status==="GAGAL"&&!c.params.from&&!c.params.to)'))
  await choose('#confirmation-period', 'today')
  await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 6 pesan")')
  assert.ok(await ev('!document.querySelector(".confirmation-table").textContent.includes("Siswa Gagal Lama")'))
  await choose('#confirmation-status', '')
  await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 24 pesan")')
  assert.ok(await ev('document.querySelector("#confirmation-period").textContent.includes("7 Hari Terakhir")'))
  await set('{mode:"normal"}')
  console.log('PASS default WITA period, GAGAL includes older messages, explicit period narrowing, filter reset and loaded-row pagination')

  await set('{mode:"large"}'); await refresh()
  await until('document.querySelector(".confirmation-state")?.textContent.includes("200 dari 258")')
  assert.equal(await ev('document.querySelector(".confirmation-sent strong").textContent'), '6')
  assert.equal(await ev('document.querySelector(".confirmation-waiting strong").textContent'), '244')
  await choose('#confirmation-status', 'TERKIRIM'); await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 6 pesan")')
  assert.equal(await ev('document.querySelector(".confirmation-waiting strong").textContent'), '244')
  await choose('#confirmation-type', 'PERUBAHAN_JADWAL'); await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 3 pesan")')
  await choose('#confirmation-status', ''); await choose('#confirmation-type', '')
  await until('document.querySelector(".confirmation-state")?.textContent.includes("200 dari 258")')
  await set('{mode:"normal",fail:"PERUBAHAN_JADWAL"}'); await click('#confirmation-refresh')
  await until('document.querySelector(".confirmation-page .data-load-error button:enabled")')
  assert.equal(await ev('document.querySelector(".confirmation-sent strong").textContent'), '—')
  await set('{fail:""}'); await click('.data-load-error button'); await until('document.querySelector(".confirmation-table")')
  await set('{mode:"names-error"}'); await refresh(); await until('document.querySelector(".confirmation-state")?.textContent.includes("nama pengajar")')
  await set('{mode:"normal"}'); await refresh()
  await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 24 pesan") && !document.querySelector(".confirmation-state")?.textContent.includes("nama pengajar")')
  console.log('PASS >100 summary, all-status statistics under selected status, type filters, partial GET failure, retry and optional catalog error')

  await set('{holdType:"KONFIRMASI"}'); await choose('#confirmation-type', 'KONFIRMASI')
  await until('window.confirmationFixture.releases.length>0')
  await choose('#confirmation-type', 'PERUBAHAN_JADWAL')
  const changeTableReady = 'document.querySelector(".confirmation-table tbody tr") && document.querySelector(".confirmation-footer")?.textContent.includes("dari 12 pesan")'
  await until(changeTableReady)
  await set('{holdType:""}'); await ev('window.confirmationFixture.releases.splice(0).forEach(resolve=>resolve())')
  await until(changeTableReady)
  assert.ok(await ev('!document.querySelector(".confirmation-table").textContent.includes("Jadwal Baru")'))
  await choose('#confirmation-type', '')
  await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 24 pesan")')
  await set('{holdSearch:"Siswa"}'); await fill('#confirmation-search', 'Siswa'); await until('window.confirmationFixture.releases.length>0')
  await fill('#confirmation-search', 'kosong'); await until('document.querySelector(".confirmation-empty")')
  await set('{holdSearch:""}'); await ev('window.confirmationFixture.releases.splice(0).forEach(resolve=>resolve())')
  assert.equal(await ev('document.querySelector(".confirmation-sent strong").textContent'), '0')
  await fill('#confirmation-search', ''); await until('document.querySelector(".confirmation-footer")?.textContent.includes("dari 24 pesan")')
  console.log('PASS filter/search cancellation, stale responses rejected and complete empty results distinguish zero from failure')

  await choose('#confirmation-period', 'custom')
  for (const selector of ['#confirmation-first', '#confirmation-last']) {
    await click(selector); await until('document.querySelector(".app-calendar-popup")')
    await ev('[...document.querySelectorAll(".app-calendar-popup [data-date]")].find(el=>el.dataset.date===window.confirmationFixture.today).click()')
    await until('!document.querySelector(".app-calendar-popup")')
  }
  await until('document.querySelector(".confirmation-table")')
  assert.ok(await ev('window.confirmationFixture.calls.some(c=>c.params?.from?.endsWith("T00:00:00+08:00")&&c.params.to?.endsWith("T23:59:59.999+08:00"))'))
  await ev('document.querySelector("#confirmation-search").focus()'); await key('Tab', 9)
  assert.ok(await ev('document.activeElement.matches(":focus-visible")'))
  await ev('document.querySelector("#confirmation-status").focus()'); await key('ArrowDown', 40)
  await until('document.querySelector("[role=option]")'); await key('Escape', 27)
  await until('!document.querySelector("[role=option]")'); await until('document.activeElement.id==="confirmation-status"')
  const ax = await p.send('Accessibility.getFullAXTree')
  assert.ok(ax.nodes.some(node => !node.ignored && node.role?.value === 'heading' && node.name?.value === 'Konfirmasi Jadwal'))
  for (const width of [320, 390, 768, 1024, 1440]) {
    await p.send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false })
    await ev('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'), 'No page overflow ' + width)
    assert.ok(await ev('[...document.querySelectorAll(".confirmation-toolbar .app-control")].every(el=>el.getBoundingClientRect().height<100)'), 'Compact controls ' + width)
    if(width===1440)assert.ok(await ev('(()=>{const cells=document.querySelector(".confirmation-table tbody tr").children;return cells[3].getBoundingClientRect().width>cells[1].getBoundingClientRect().width})()'), 'Schedule details have enough horizontal space')
    if ([320, 1440].includes(width)) {
      const shot = await p.send('Page.captureScreenshot', { format: 'png' })
      writeFileSync((process.env.TEMP || '/tmp') + '/sunar-confirmations-' + width + '.png', Buffer.from(shot.data, 'base64'))
    }
  }
  assert.ok(await ev('window.confirmationFixture.peak<=3'))
  assert.ok(await ev('window.confirmationFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login")'))
  console.log('PASS WITA date filtering on a different device timezone, keyboard/focus, AX tree, 320–1440px; no real mutations')
} finally {
  await p.send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Jakarta' }).catch(() => {})
  await ev('if(window.confirmationFixture){window.confirmationFixture.api.defaults.adapter=window.confirmationFixture.original;window.confirmationFixture.api.defaults.baseURL=window.confirmationFixture.originalBase;delete window.confirmationFixture}').catch(() => {})
  p.close()
}
