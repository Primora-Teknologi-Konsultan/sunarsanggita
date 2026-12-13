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
 const f=window.studentFixture={students,mutations:[],history:[],listReads:0,fail:false,hold:false}
 api.defaults.baseURL='https://sunar-fixture.invalid/api'
 api.defaults.adapter=async config=>{
   const {url,method}=config
   const ok=(data,meta)=>({config,status:200,headers:{},data:{success:true,data,...(meta?{meta}:{})}})
   const fail=(status,message)=>{throw {config,response:{status,data:{success:false,message}}}}
   const profile={id:id(999),name:'Admin Fixture',role:'ADMIN',isActive:true}
   if(url==='/auth/login')return ok({accessToken:'fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.fixture',tokenType:'Bearer',user:profile})
   if(url==='/auth/me')return ok(profile)
   if(url==='/instruments')return ok([instrument])
   if(url==='/students'&&method==='get'){f.listReads++;return ok(students)}
   if(url?.startsWith('/students/')){
     const [,,studentId,sub]=url.split('/')
     const index=students.findIndex(row=>row.id===studentId)
     if(index===-1)fail(404,'Siswa tidak ditemukan')
     if(method==='get')return ok(sub==='status-history'?f.history.filter(row=>row.studentId===studentId):students[index])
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
       f.history.push({id:id(50+f.history.length),studentId,previousStatus:students[index].status,newStatus:body.status,reason:body.statusReason,createdAt:new Date().toISOString(),actor:profile})
       students[index]={...students[index],status:body.status}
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
} finally {
  p.close()
}
