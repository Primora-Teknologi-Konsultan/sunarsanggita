import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { browserPage } from './cdp.mjs'
const p = await browserPage(), ev = expression => p.evaluate(expression), until = expression => p.until('Boolean(' + expression + ')')
const click = selector => ev('document.querySelector(' + JSON.stringify(selector) + ').click()')
const fill = (selector, value) => ev('(()=>{const el=document.querySelector(' + JSON.stringify(selector) + ');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,' + JSON.stringify(value) + ');el.dispatchEvent(new Event("input",{bubbles:true}))})()')
const key = async (name, code) => { await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code, ...(name === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}) }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code }) }
const route = async url => { await ev('history.pushState({},"",' + JSON.stringify(url) + ');dispatchEvent(new PopStateEvent("popstate"))') }
const choose = async (selector, value) => { await click(selector); await until('document.querySelector("[role=option]")'); await ev('[...document.querySelectorAll("[role=option]")].find(el=>el.dataset.value===' + JSON.stringify(value) + ').click()'); await until('!document.querySelector("[role=option]")') }
const styles = selector => ev('(()=>{const e=document.querySelector(' + JSON.stringify(selector) + '),s=getComputedStyle(e);return {height:e.getBoundingClientRect().height,radius:s.borderRadius,padding:s.padding,font:s.fontSize,color:s.color,background:s.backgroundColor,border:s.borderColor}})()')
try {
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false })
  await p.send('Page.navigate', { url: 'http://localhost:5173/login' }); await until('document.querySelector("#username")')
  await ev('(async()=>{const {api}=await import("/src/services/api.js"),{scheduleDate}=await import("/src/utils/scheduleDates.js");const id=n=>"bc000000-0000-4000-8000-"+String(n).padStart(12,"0"),today=scheduleDate(),instrument={id:id(1),name:"Piano Fixture",isActive:true},branch={id:id(2),name:"Cabang Fixture",isActive:true};const studios=Array.from({length:13},(_,n)=>({id:id(100+n),branchId:branch.id,name:"Studio Fixture "+n,address:"Alamat Studio Fixture",maxCapacity:8,isActive:true})),teacher={id:id(3),user:{id:id(4),name:"Pengajar Fixture",isActive:true},teacherCode:"PGJ-FIXTURE",whatsapp:"6281200000001",isActive:true,instruments:[{instrument}],studios:[{studio:studios[0]}]},students=Array.from({length:13},(_,n)=>({id:id(200+n),name:"Siswa Fixture "+n,whatsapp:"6281200000002",guardianId:null,guardian:null,status:"AKTIF",instruments:[{instrument,isPrimary:true}]}));const a=window.adminUiFixture={api,adapter:api.defaults.adapter,baseURL:api.defaults.baseURL,today,fail:"",empty:false,calls:[]};api.defaults.baseURL="https://sunar-fixture.invalid/api";api.defaults.adapter=async config=>{a.calls.push({url:config.url,method:config.method,params:config.params});if(config.method!=="get"&&config.url!=="/auth/login")throw Error("Mutation blocked");const ok=(data,meta)=>({config,status:200,headers:{},data:{success:true,data,...(meta?{meta}:{})}});if(config.url==="/auth/login")return ok({accessToken:"fixture."+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+".fixture",tokenType:"Bearer",user:{id:id(999),role:"ADMIN"}});if(config.url==="/auth/me")return ok({id:id(999),name:"Admin Fixture",role:"ADMIN",isActive:true});if(config.url===a.fail)throw {config,response:{status:500,data:{}}};if(config.url==="/instruments")return ok([instrument]);if(config.url==="/branches")return ok([branch]);if(config.url==="/studios")return ok(studios);if(config.url==="/teachers")return ok([teacher]);if(config.url==="/students")return ok(a.empty?[]:students);if(config.url==="/guardians"||config.url==="/schedules")return ok([]);if(config.url==="/capacity/studios")return ok({date:today,startTime:config.params.startTime,endTime:"09:00",studios:[]});if(config.url!=="/notifications")throw Error("Unexpected endpoint");const type=config.params.type,base=type==="KONFIRMASI"?1000:type==="PERUBAHAN_JADWAL"?2000:3000;let rows=Array.from({length:4},(_,n)=>({id:id(base+n),scheduleId:id(50),type,status:["TERJADWAL","DIPROSES","TERKIRIM","GAGAL"][n],recipient:"WALI",channel:n===0?"IN_APP":"WHATSAPP",scheduledAt:today+"T08:00:00+08:00",createdAt:today+"T00:00:00+08:00",sentAt:n===2?today+"T09:00:00+08:00":null,schedule:{id:id(50),teacherId:teacher.id,teacher,instrument,studio:studios[0],startsAt:today+"T10:00:00+08:00",endsAt:today+"T11:00:00+08:00",locationType:"STUDIO",status:"DIBUKA"},enrollment:{student:{name:"Siswa Fixture "+n,guardian:{name:"Wali Fixture"}},confirmationStatus:"MENUNGGU"}}));if(config.params.search)rows=rows.filter(row=>row.enrollment.student.name.toLowerCase().includes(config.params.search.toLowerCase()));const summary=Object.fromEntries(["TERJADWAL","DIPROSES","TERKIRIM","GAGAL"].map(status=>[status,rows.filter(row=>row.status===status).length]));if(config.params.status)rows=rows.filter(row=>row.status===config.params.status);return ok(rows,{summary})}})()')
  await fill('#username', 'fixture'); await fill('#password', 'fixture'); await click('button[type=submit]'); await until('location.pathname==="/admin/dashboard"')
  let referenceStats, referenceControls, referencePeriodOptions
  for (const [url, prefix, columns] of [['konfirmasi-jadwal', 'confirmation', 6], ['pengingat', 'reminder', 5]]) {
    await route('/admin/' + url); await until('document.querySelector("#' + prefix + '-search")&&document.querySelector(".confirmation-table")')
    assert.ok(await ev('["#' + prefix + '-search","#' + prefix + '-refresh","#' + prefix + '-period","#' + prefix + '-status","#' + prefix + '-recipient"].every(s=>document.querySelector(s).closest(".confirmation-table-card"))'), 'All controls stay inside the table card')
    assert.equal(await ev('document.querySelectorAll(".confirmation-table-card").length'), 1)
    assert.equal(await ev('document.querySelectorAll(".confirmation-table-card h2").length'), 1)
    assert.equal(await ev('document.querySelectorAll(".confirmation-table thead th").length'), columns)
    const stats = await ev('[...document.querySelectorAll(".confirmation-stat")].map(e=>{const s=getComputedStyle(e),icon=e.querySelector("svg");return {height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,background:s.backgroundColor,border:s.borderColor,padding:s.padding,radius:s.borderRadius,icon:icon.innerHTML,iconColor:getComputedStyle(icon).color,titleSize:getComputedStyle(e.querySelector("h2")).fontSize}})')
    const controls = await styles('#' + prefix + '-status')
    assert.ok(await ev('[...document.querySelectorAll(".confirmation-toolbar .app-control-chevron")].every(e=>getComputedStyle(e).display!=="none"&&e.getBoundingClientRect().width>0)'), 'Visible dropdown chevrons')
    if (referenceStats) { assert.deepEqual(stats, referenceStats); assert.deepEqual(controls, referenceControls) }
    else { referenceStats = stats; referenceControls = controls }
    await click('#' + prefix + '-period'); await until('document.querySelector("[role=option]")')
    const options = await ev('[...document.querySelectorAll("[role=option]")].map(e=>e.textContent)')
    if (referencePeriodOptions) assert.deepEqual(options, referencePeriodOptions); else referencePeriodOptions = options
    await key('Escape', 27); await until('document.activeElement.id==="' + prefix + '-period"')
    await choose('#' + prefix + '-period', 'today'); await until('document.querySelector(".confirmation-table")')
    assert.ok(await ev('window.adminUiFixture.calls.some(c=>c.params?.from===window.adminUiFixture.today+"T00:00:00+08:00"&&c.params.to===window.adminUiFixture.today+"T23:59:59.999+08:00")'))
    await choose('#' + prefix + '-period', 'custom'); await until('document.querySelector("#' + prefix + '-first")')
    await click('#' + prefix + '-first'); await until('document.querySelector(".app-calendar-popup")'); await key('Escape', 27); await until('document.activeElement.id==="' + prefix + '-first"')
    await choose('#' + prefix + '-period', ''); await until('document.querySelector(".confirmation-table")')
    assert.ok(await ev('!document.querySelector("#' + prefix + '-first")&&!document.querySelector("#' + prefix + '-last")'))
    for (const width of [320, 390, 768, 1024, 1440]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false })
      await ev('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
      assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'), prefix + ' overflow ' + width)
      assert.equal(await ev('document.querySelector(".notification-header-actions input").getBoundingClientRect().height'), await ev('document.querySelector(".notification-header-actions > button").getBoundingClientRect().height'))
      if ([320, 1440].includes(width)) { const shot = await p.send('Page.captureScreenshot', { format: 'png' }); writeFileSync((process.env.TEMP || '/tmp') + '/sunar-admin-' + prefix + '-' + width + '.png', Buffer.from(shot.data, 'base64')) }
    }
  }
  console.log('PASS consistent status cards/icons/colors, controls inside one card, period options/WITA, custom date focus, existing columns, 320–1440px')

  await route('/admin/data-pengajar'); await until('document.querySelector(".teacher-table")')
  const teacherSearch = await styles('#teacher-search'), teacherAdd = await styles('.teacher-add')
  for (const [url, prefix, name] of [['data-siswa', 'student', 'Siswa'], ['data-studio', 'studio', 'Studio']]) {
    await route('/admin/' + url); await until('document.querySelector("#' + prefix + '-search")&&document.querySelector(".student-table")')
    assert.equal(await ev('document.querySelectorAll(".student-table-card").length'), 1)
    assert.ok(await ev('document.querySelector("#' + prefix + '-search").closest(".admin-list-header").querySelector("h2").textContent==="Daftar ' + name + '"'))
    assert.ok(await ev('Boolean(document.querySelector(".student-add").closest(".student-table-card"))'))
    assert.equal(await ev('document.querySelectorAll(".student-table tbody tr").length'), 10)
    assert.deepEqual(await styles('#' + prefix + '-search'), teacherSearch)
    assert.deepEqual(await styles('.student-add'), teacherAdd)
    await click('.student-table-footer button[aria-label="Halaman 2"]'); await until('document.querySelectorAll(".student-table tbody tr").length===3')
    await fill('#' + prefix + '-search', 'Fixture 12'); await until('document.querySelectorAll(".student-table tbody tr").length===1')
    await fill('#' + prefix + '-search', ''); await until('document.querySelectorAll(".student-table tbody tr").length===10')
    await ev('document.querySelector("#' + prefix + '-search").focus()'); await key('Tab', 9)
    assert.ok(await ev('document.activeElement.matches(".student-add:focus-visible")'))
    await key('Enter', 13); await until('document.querySelector("[role=dialog]")')
    await key('Escape', 27); await until('!document.querySelector("[role=dialog]")'); await until('document.activeElement.matches(".student-add")')
    const ax = await p.send('Accessibility.getFullAXTree')
    assert.ok(ax.nodes.some(node => !node.ignored && node.role?.value === 'heading' && node.name?.value === 'Daftar ' + name))
    for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false })
      await ev('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
      assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'), prefix + ' overflow ' + width)
      assert.ok(await ev('(()=>{const r=document.querySelector(".student-table-card").getBoundingClientRect();return ["#' + prefix + '-search",".student-add"].every(s=>{const e=document.querySelector(s).getBoundingClientRect();return e.left>=r.left&&e.right<=r.right+1})})()'))
      if ([320, 1440].includes(width)) { const shot = await p.send('Page.captureScreenshot', { format: 'png' }); writeFileSync((process.env.TEMP || '/tmp') + '/sunar-admin-' + prefix + '-' + width + '.png', Buffer.from(shot.data, 'base64')) }
    }
  }
  await route('/admin/data-pengajar'); await until('document.querySelector(".teacher-table")')
  await ev('window.adminUiFixture.fail="/students"'); await route('/admin/data-siswa'); await until('document.querySelector(".data-load-error")')
  assert.ok(await ev('Boolean(document.querySelector(".student-table-card .admin-list-header #student-search")&&document.querySelector(".student-table-card .student-add"))'))
  await ev('window.adminUiFixture.fail=""'); await click('.data-load-error button'); await until('document.querySelector(".student-table")')
  assert.ok(await ev('window.adminUiFixture.calls.every(c=>c.method==="get"||c.url==="/auth/login")'))
  console.log('PASS master toolbar parity with Teachers, search/pagination, keyboard Add/dialog focus restoration, error/retry, AX and responsive cards; mock-only data')
} finally {
  await ev('if(window.adminUiFixture){window.adminUiFixture.api.defaults.adapter=window.adminUiFixture.adapter;window.adminUiFixture.api.defaults.baseURL=window.adminUiFixture.baseURL;delete window.adminUiFixture}').catch(() => {})
  p.close()
}
