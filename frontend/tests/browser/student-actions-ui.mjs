import assert from 'node:assert/strict'
import { browserPage } from './cdp.mjs'

const p = await browserPage()
const ev = x => p.evaluate(x)
const until = x => p.until('Boolean('+x+')')
const click = s => ev('void document.querySelector('+JSON.stringify(s)+').click()')
const fill = (s,v,kind='HTMLInputElement') => ev('(()=>{const e=document.querySelector('+JSON.stringify(s)+');Object.getOwnPropertyDescriptor('+kind+'.prototype,"value").set.call(e,'+JSON.stringify(v)+');e.dispatchEvent(new Event("input",{bubbles:true}))})()')
const escape = async () => {
  for (const type of ['keyDown','keyUp']) await p.send('Input.dispatchKeyEvent', {type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
}
const detail = '.detail-student-dialog'
const confirm = '.student-action-dialog'
const edit = '.edit-student-dialog'
const statusConfirm = '.student-status-confirm-dialog'
const key = async (key, code) => {
  for (const type of ['keyDown', 'keyUp']) await p.send('Input.dispatchKeyEvent', {type, key, code:key, windowsVirtualKeyCode:code})
}
const select = async (selector, value) => {
  await ev('document.querySelector('+JSON.stringify(selector)+').focus()')
  await key('ArrowDown', 40)
  const option = '[role="option"][data-value="'+value+'"]'
  await until('document.querySelector('+JSON.stringify(option)+')')
  await click(option)
  await until('!document.querySelector("[role=option]")')
}
const openDetail = async name => {
  await click('button[aria-label="Detail Siswa: '+name+'"]')
  await until('document.querySelector(".detail-student-dialog button[data-variant=destructive]")')
}
const count = () => ev('window.studentFixture.mutations.length')

try {
  await p.send('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:1,mobile:true})
  await p.send('Page.navigate',{url:'http://localhost:5173/login'})
  await until('document.querySelector("#username")')
  await ev(`(async()=>{
 const {api}=await import('/src/services/api.js')
 const id=n=>'b1000000-0000-4000-8000-'+String(n).padStart(12,'0')
 const instrument={id:id(10),name:'Piano Fixture',isActive:true}
 const students=['Siswa Bersejarah','Siswa Baru'].map((name,n)=>({id:id(n+1),name,whatsapp:'6281200000001',guardianId:null,guardian:null,status:'AKTIF',instruments:[{instrument,isPrimary:true}]}))
 const guardian={id:id(11),name:'Wali Terdaftar Fixture',whatsapp:'6281200000002',students:[]}
 const f=window.studentFixture={students,mutations:[],history:[],detailReads:0,historyReads:0,listReads:0,fail:false,hold:false}
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
   const {url,method}=config
   const ok=(data,meta)=>({config,status:200,headers:{},data:{success:true,data,...(meta?{meta}:{})}})
   const fail=(status,message)=>{throw {config,response:{status,data:{success:false,message}}}}
   const profile={id:id(999),name:'Admin Fixture',role:'ADMIN',isActive:true}
   if(url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:profile})
   if(url==='/auth/me')return ok(profile)
   if(url==='/instruments')return ok([instrument])
   if(url==='/guardians'&&method==='get')return ok([guardian])
   if(url==='/guardians/'+guardian.id&&method==='get')return ok(guardian)
   if(url==='/students'&&method==='get'){f.listReads++;return ok(students)}
   if(url==='/students'&&method==='post'){
     const body=JSON.parse(config.data)
     f.mutations.push({method,url,body})
     const created={id:id(3),...body,status:'AKTIF',guardian:body.guardianId?guardian:null,instruments:[{instrument,isPrimary:true}]}
     students.push(created)
     return ok(created)
   }
   if(url?.startsWith('/students/')){
     const [,,studentId,sub]=url.split('/')
     const index=students.findIndex(row=>row.id===studentId)
     if(index===-1)fail(404,'Siswa tidak ditemukan')
     if(method==='get'){
       if(sub==='status-history'){f.historyReads++;return ok(f.history.filter(row=>row.studentId===studentId))}
       f.detailReads++
       return ok(students[index])
     }
     const body=config.data?JSON.parse(config.data):null
     f.mutations.push({method,url,body})
     if(method==='delete'){
       if(studentId===id(1))fail(409,'Siswa memiliki riwayat pendaftaran; ubah status menjadi NONAKTIF')
       students.splice(index,1)
       return {config,status:204,headers:{},data:''}
     }
     if(method==='patch'){
       if(f.fail)fail(500,'Fixture gagal')
       if(f.hold)await new Promise(resolve=>{f.release=resolve})
       const {statusReason,...patch}=body
       if(patch.status&&patch.status!==students[index].status)f.history.push({id:id(50+f.history.length),studentId,previousStatus:students[index].status,newStatus:patch.status,reason:statusReason,createdAt:new Date().toISOString(),actor:profile})
       students[index]={...students[index],...patch}
       return ok(students[index])
     }
   }
   if(method!=='get')throw Error('Unexpected mutation')
   if(url==='/notifications')return ok([],{summary:{TERJADWAL:0,DIPROSES:0,TERKIRIM:0,GAGAL:0}})
   if(url==='/capacity/studios')return ok({...config.params,endTime:'09:00',studios:[]})
   return ok([])
 }
})()`)
  await fill('#username','fixture'); await fill('#password','fixture'); await click('button[type=submit]')
  await until('location.pathname==="/admin/dashboard"')
  await ev('history.pushState({},"","/admin/data-siswa");dispatchEvent(new PopStateEvent("popstate"))')
  await until('document.querySelector(".student-table")?.textContent.includes("Siswa Bersejarah")')
  await openDetail('Siswa Bersejarah')
  for (const width of [320, 375, 390, 768, 1440]) {
    await p.send('Emulation.setDeviceMetricsOverride', {width,height:700,deviceScaleFactor:1,mobile:width<768})
    assert.ok(await ev('(()=>{const modal=document.querySelector(".detail-student-dialog"); const grid=modal.querySelector(".studio-detail-metrics"); return grid&&modal.getBoundingClientRect().width<=innerWidth&&modal.scrollWidth<=modal.clientWidth+1&&grid.scrollWidth<=grid.clientWidth+1})()'), 'Detail modal must fit viewport '+width)
  }
  await p.send('Emulation.setDeviceMetricsOverride', {width:320,height:568,deviceScaleFactor:1,mobile:true})
  await click(detail+' button[data-variant=destructive]')
  await until('document.activeElement.textContent==="Batal"')
  assert.ok(await ev('(()=>{const d=document.querySelector(".student-action-dialog");return d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().width<=innerWidth})()'))
  await escape()
  await until('!document.querySelector(".student-action-dialog")&&document.activeElement.textContent==="Hapus Permanen"')
  assert.equal(await count(),0)

  await click(detail+' button[data-variant=destructive]')
  await click(confirm+' button[type=submit]')
  await until('document.querySelector(".student-action-dialog [role=alert]")?.textContent.includes("riwayat pendaftaran")')
  assert.equal(await count(),1)
  assert.equal(await ev('window.studentFixture.students[0].status'),'AKTIF')
  await click(confirm+' footer button[type=button]')
  await until('!document.querySelector(".student-action-dialog")')

  await click(detail+' button[aria-haspopup=dialog][data-variant=outline]')
  await until('document.querySelector("#student-inactive-reason")')
  await fill('#student-inactive-reason','  Libur panjang  ','HTMLTextAreaElement')
  await ev('window.studentFixture.fail=true')
  await click(confirm+' button[type=submit]')
  await until('document.querySelector(".student-action-dialog [role=alert]")?.textContent.includes("belum dapat dipastikan")')
  assert.equal(await count(),2)
  assert.equal(await ev('document.querySelector("#student-inactive-reason").value'),'  Libur panjang  ')
  assert.equal(await ev('window.studentFixture.students[0].status'),'AKTIF')
  assert.ok(await ev('document.querySelector(".student-action-dialog button[type=submit]").disabled'))
  await ev('document.querySelector(".student-action-dialog form").requestSubmit()')
  assert.equal(await count(),2)
  await escape()
  await until('!document.querySelector(".student-action-dialog")')
  await escape()
  await until('!document.querySelector(".detail-student-dialog")')
  await openDetail('Siswa Bersejarah')
  await click(detail+' button[aria-haspopup=dialog][data-variant=outline]')
  await fill('#student-inactive-reason','  Libur panjang  ','HTMLTextAreaElement')
  await ev('window.studentFixture.fail=false;window.studentFixture.hold=true')
  await ev('(()=>{const f=document.querySelector(".student-action-dialog form");f.requestSubmit();f.requestSubmit()})()')
  await until('window.studentFixture.release&&document.querySelector(".student-action-dialog form").getAttribute("aria-busy")==="true"')
  await escape()
  assert.ok(await ev('Boolean(document.querySelector(".student-action-dialog"))'))
  assert.equal(await count(),3)
  await ev('window.studentFixture.release()')
  await until('!document.querySelector(".student-action-dialog")&&document.querySelector(".student-status-history")?.textContent.includes("Libur panjang")')
  assert.deepEqual(await ev('window.studentFixture.mutations.at(-1).body'),{status:'NONAKTIF',statusReason:'Libur panjang'})
  assert.ok(await ev('document.querySelector(".student-table").textContent.includes("Status: Nonaktif")&&document.querySelector(".detail-student-dialog").textContent.includes("Piano Fixture")'))
  await until('document.activeElement.textContent==="Tutup"')
  const statusAction = detail + ' button[aria-haspopup=dialog][data-variant=outline]'
  assert.equal(await ev('document.querySelector('+JSON.stringify(statusAction)+').textContent'),'Aktifkan Kembali')
  await click(statusAction)
  await until('document.querySelector(".student-action-dialog h2")?.textContent==="Aktifkan Kembali Siswa?"')
  assert.equal(await ev('Boolean(document.querySelector("#student-inactive-reason"))'),false)
  await escape()
  await until('!document.querySelector(".student-action-dialog")&&document.activeElement.textContent==="Aktifkan Kembali"')
  assert.equal(await count(),3)
  await ev('window.studentFixture.hold=false')
  await click(statusAction)
  await click(confirm+' button[type=submit]')
  await until('!document.querySelector(".student-action-dialog")&&document.querySelector(".student-status-history").textContent.includes("Nonaktif")&&document.querySelector(".student-table").textContent.includes("Status: Aktif")')
  assert.deepEqual(await ev('window.studentFixture.mutations.at(-1).body'),{status:'AKTIF'})
  await until('document.activeElement.textContent==="Tutup"')
  await escape()
  await until('!document.querySelector(".detail-student-dialog")')

  await p.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false})
  await openDetail('Siswa Baru')
  await click(detail+' button[data-variant=destructive]')
  await click(confirm+' button[type=submit]')
  await until('!document.querySelector(".detail-student-dialog")&&!document.querySelector(".student-table")?.textContent.includes("Siswa Baru")')
  await until('document.activeElement.matches(".student-add")&&window.studentFixture.listReads>=3')
  assert.deepEqual(await ev('window.studentFixture.mutations.map(m=>m.method)'),['delete','patch','patch','patch','delete'])
  console.log('PASS cancellation, history conflict, API failure, double-submit guard, NONAKTIF/status history, DELETE 204, refresh and focus at mobile and desktop widths')

  await p.send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true})
  await click('button[aria-label="Edit Siswa: Siswa Bersejarah"]')
  const status = edit+' #new-schedule-status'
  await until('document.querySelector('+JSON.stringify(status)+')?.textContent==="Aktif"')
  assert.equal(await ev('document.querySelector("#student-status-reason")'),null)
  const tree = await p.send('Accessibility.getFullAXTree')
  assert.ok(tree.nodes.some(node=>node.role?.value==='combobox'&&node.name?.value==='Status Siswa'))
  await select(status,'CUTI')
  await until('document.querySelector("#student-status-reason")')
  await fill('#student-status-reason','  Cuti semester  ','HTMLTextAreaElement')
  const beforeStatus = await count()
  await click(edit+' .schedule-save')
  await until('document.activeElement.matches(".student-status-confirm-dialog footer button")&&document.activeElement.textContent==="Batal"')
  assert.ok(await ev('document.querySelector(".student-status-confirm-dialog").textContent.includes("dari Aktif menjadi Cuti")'))
  assert.equal(await count(),beforeStatus)
  await escape()
  await until('!document.querySelector(".student-status-confirm-dialog")&&document.activeElement.matches(".edit-student-dialog .schedule-save")')
  assert.equal(await ev('document.querySelector("#student-status-reason").value'),'  Cuti semester  ')
  assert.equal(await count(),beforeStatus)
  await select(status,'AKTIF')
  assert.equal(await ev('document.querySelector("#student-status-reason")'),null)
  await click(edit+' .schedule-save')
  await until('!document.querySelector(".edit-student-dialog")')
  assert.equal(await count(),beforeStatus)
  await click('button[aria-label="Edit Siswa: Siswa Bersejarah"]')
  await until('document.querySelector('+JSON.stringify(status)+')?.textContent==="Aktif"')
  await select(status,'CUTI')
  await fill('#student-status-reason','  Cuti semester  ','HTMLTextAreaElement')
  const readsBefore = await ev('(()=>{const {listReads,detailReads,historyReads}=window.studentFixture;return [listReads,detailReads,historyReads]})()')
  await click(edit+' .schedule-save')
  await until('document.querySelector(".student-status-confirm-dialog")')
  await ev('window.studentFixture.hold=true')
  await ev('(()=>{const save=document.querySelector(".student-status-confirm-dialog footer button:last-child");save.click();save.click()})()')
  await until('window.studentFixture.mutations.length==='+String(beforeStatus+1)+'&&document.querySelector(".student-status-confirm-dialog footer").getAttribute("aria-busy")==="true"')
  assert.ok(await ev('document.activeElement.matches(".student-status-confirm-dialog footer button:last-child[aria-disabled=true]")'))
  await escape()
  assert.ok(await ev('Boolean(document.querySelector(".student-status-confirm-dialog"))'))
  await ev('window.studentFixture.hold=false;window.studentFixture.release()')
  await until('!document.querySelector(".edit-student-dialog")&&!document.querySelector(".student-status-confirm-dialog")&&document.querySelector(".student-status-history")?.textContent.includes("Cuti semester")')
  await until('document.querySelector(".student-table")?.textContent.includes("Status: Cuti")')
  assert.ok(await ev('document.querySelector(".detail-student-dialog .studio-detail-status")?.textContent==="Cuti"'))
  assert.deepEqual(await ev('window.studentFixture.mutations.at(-1).body'),{status:'CUTI',statusReason:'Cuti semester'})
  assert.equal(await count(),beforeStatus+1)
  assert.ok(await ev('(()=>{const {listReads,detailReads,historyReads}=window.studentFixture;return [listReads,detailReads,historyReads].every((v,i)=>v>'+JSON.stringify(readsBefore)+'[i])})()'))
  await until('document.activeElement.closest(".detail-student-dialog")')
  await escape()
  await until('!document.querySelector(".detail-student-dialog")')

  await click('.student-add')
  const add = '.add-student-dialog'
  await until('document.querySelector(".add-student-dialog #new-schedule-instrument")')
  assert.ok(await ev('!document.querySelector(".add-student-dialog #new-schedule-status")'))
  await fill('#new-student-name','Siswa Default Fixture')
  await select('#new-schedule-instrument','b1000000-0000-4000-8000-000000000010')
  await click(add+' input[name=contactType][value=guardian]')
  await until('document.querySelector(".add-student-dialog")?.textContent.includes("Wali/Orang Tua")&&document.querySelector(".add-student-dialog")?.textContent.includes("Data Wali")')
  assert.ok(await ev('document.querySelector(".add-student-dialog").textContent.includes("Wali Terdaftar")&&document.querySelector(".add-student-dialog").textContent.includes("Wali Baru")'))
  await click(add+' input[name=guardianMode][value=new]')
  await until('document.querySelector("#new-student-guardianName")&&document.querySelector("#new-student-guardianPhone")')
  await click(add+' input[name=guardianMode][value=existing]')
  await until('document.querySelector("#new-schedule-guardianId")')
  await select('#new-schedule-guardianId','b1000000-0000-4000-8000-000000000011')
  await until('document.querySelector(".add-student-dialog dl")?.textContent.includes("Wali Terdaftar Fixture")')
  assert.ok(await ev('document.querySelector(".add-student-dialog dl").textContent.includes("6281200000002")'))
  await click(add+' .schedule-save')
  await until('!document.querySelector(".add-student-dialog")&&document.querySelector(".student-table")?.textContent.includes("Siswa Default Fixture")')
  const created = await ev('window.studentFixture.mutations.at(-1)')
  assert.equal(created.method,'post')
  assert.deepEqual(Object.keys(created.body).sort(),['guardianId','instrumentIds','name','whatsapp'])
  assert.ok(await ev('document.querySelector(".student-table").textContent.includes("Status: Aktif")'))
  console.log('PASS edit-only status, cancellation/no-op, one confirmed PATCH with optional reason, fresh list/detail/history, mobile focus, and Add preserving guardian controls and API default')
} finally {
  p.close()
}
