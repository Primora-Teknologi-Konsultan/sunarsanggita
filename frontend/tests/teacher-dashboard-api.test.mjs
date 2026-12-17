import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { renderToStaticMarkup } from 'react-dom/server'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
  const { api } = await vite.ssrLoadModule('/src/services/api.js')
  const { createTeacherDashboardReader, teacherDashboardError } = await vite.ssrLoadModule('/src/services/teacherDashboard.js')
  const { buildTeacherSummary } = await vite.ssrLoadModule('/src/utils/teacherDashboard.js')
  const { readSummary, speechSupported, indonesianVoice, observeSpeechVoices } = await vite.ssrLoadModule('/src/services/speech.js')
  const { default: Card } = await vite.ssrLoadModule('/src/components/teacher/TeacherScheduleCard.jsx')
  const d = await vite.ssrLoadModule('/src/utils/scheduleDates.js')
  const id = n => '98000000-0000-4000-8000-'+String(n).padStart(12,'0')
  const date='2026-12-31', teacherId=id(90), instrument={id:id(91),name:'Piano Fixture'}, studio={id:id(92),name:'Studio Fixture'}
  const enroll=(n,s,status='MENUNGGU')=>({id:id(n*100+s),scheduleId:id(n),studentId:id(10000+s),student:{id:id(10000+s),name:'Siswa Fixture '+s},confirmationStatus:status})
  const slot=(n,day=date,extra={})=>({id:id(n),teacherId,teacher:{id:teacherId,user:{name:'Pengajar Fixture'}},instrumentId:instrument.id,instrument,studioId:studio.id,studio,startsAt:day+'T08:00:00+08:00',endsAt:day+'T09:00:00+08:00',updatedAt:date+'T00:00:00+08:00',capacity:5,status:'DIBUKA',locationType:'STUDIO',_count:{enrollments:2},enrollments:[enroll(n,1),enroll(n,2),enroll(n,3,'DIBATALKAN')],...extra})
  const normal=[slot(2,date,{startsAt:date+'T10:00:00+08:00',endsAt:date+'T11:00:00+08:00',locationType:'VISIT',studioId:null,studio:null,visitAddress:'Alamat Visit Fixture',visitNotes:'Pintu samping',_count:{enrollments:1},enrollments:[enroll(2,1)]}),slot(1),slot(3,date,{_count:{enrollments:0},enrollments:[]}),slot(4,date,{status:'DIBATALKAN'}),slot(5,'2027-01-01',{recurringScheduleId:id(200)}),slot(6,'2027-03-01',{recurringScheduleId:id(200)})]
  let records=normal, failed='', held=false, releases=[], active=0, peak=0
  const calls=[]
  api.defaults.baseURL='https://sunar-fixture.invalid/api'
  api.defaults.adapter=async config=>{
    assert.equal(config.method,'get');assert.ok(config.url.startsWith('/schedules'));calls.push(config);active++;peak=Math.max(peak,active)
    try {
      if(held)await new Promise((resolve,reject)=>{const abort=()=>reject({code:'ERR_CANCELED'});config.signal?.addEventListener('abort',abort,{once:true});releases.push(()=>{config.signal?.removeEventListener('abort',abort);resolve()});if(config.signal?.aborted)abort()})
      await new Promise(resolve=>setTimeout(resolve,1))
      if(config.url===failed)throw {config,response:{status:500,data:{}}}
      const data=config.url==='/schedules'?records.filter(row=>Date.parse(row.startsAt)>=Date.parse(config.params.from)&&(!config.params.to||Date.parse(row.startsAt)<=Date.parse(config.params.to))):records.find(row=>row.id===config.url.split('/').at(-1))
      return {config,status:200,headers:{},data:{success:true,data}}
    } finally {active--}
  }
  let reader=createTeacherDashboardReader(teacherId)
  const [today,cached]=await Promise.all([reader.load(date),reader.load(date)])
  assert.equal(today.total,3);assert.equal(today.sessions.length,3);assert.ok(today.complete)
  assert.deepEqual(today.sessions.map(x=>x.scheduleId),[id(1),id(3),id(2)])
  assert.equal(today.sessions[0].enrollments.length,2)
  assert.equal(calls.filter(x=>x.url==='/schedules').length,1)
  assert.equal(calls.filter(x=>x.url==='/schedules/'+id(1)).length,1)
  assert.deepEqual(cached,today);assert.ok(peak<=3)
  const summary=buildTeacherSummary('Pengajar Fixture',date,today.sessions)
  assert.ok(summary.includes('3 sesi les'));assert.ok(summary.includes('Siswa Fixture 1, Siswa Fixture 2'));assert.ok(!summary.includes('Siswa Fixture 3'))
  assert.ok(summary.includes('Pintu samping'));assert.ok(summary.includes('Belum ada siswa terdaftar'))
  const upcoming=await reader.load(date,'upcoming')
  assert.equal(upcoming.total,2);assert.equal(upcoming.sessions[1].date,'2027-03-01')
  const limited=await reader.load(date,'today',{limit:1})
  assert.equal(limited.total,3);assert.equal(limited.complete,false);assert.equal(limited.limited,2)
  failed='/schedules/'+id(2)
  const partial=await reader.load(date,'today',{fresh:true});assert.equal(partial.failed,1);assert.equal(partial.complete,false)
  assert.equal(buildTeacherSummary('Fixture',date,partial.sessions),'')
  failed='';assert.equal((await reader.load(date,'today',{fresh:true})).complete,true)
  console.log('PASS own Teacher UUID, shared/empty/canceled sessions, active students, unique session count, all-future recurrence, ordered times, partial/limited data and speech completeness; dedup/cache/concurrency three')
  const html=renderToStaticMarkup(Card({schedule:today.sessions[0],index:0}))
  assert.ok(html.includes('<article'));assert.ok(html.includes('<h3'));assert.ok(html.includes('<dl class="teacher-details">'));assert.ok(html.includes('<dt class="teacher-detail-label">Nama Siswa</dt><dd>'));assert.ok(html.includes('Hari ini, '));assert.ok(html.includes('<time'));assert.ok(html.includes('<ul'));assert.ok(!html.includes('tabindex'));assert.ok(!html.includes('aria-labelledby'))
  const tomorrowHtml=renderToStaticMarkup(Card({schedule:upcoming.sessions[0],index:0,group:'upcoming'}))
  assert.ok(tomorrowHtml.includes('2027-01-01'));assert.ok(tomorrowHtml.includes('Mendatang, '));assert.ok(!tomorrowHtml.includes('teacher-today-lesson'))
  records=[slot(1,date,{teacherId:id(999),teacher:{id:id(999),user:{name:'Other'}}})]
  await assert.rejects(reader.load(date,'today',{fresh:true}),/Identitas pengajar/)
  records=normal;reader.clear();reader=createTeacherDashboardReader(teacherId)
  const controller=new AbortController();held=true
  const aborted=reader.load(date,'today',{signal:controller.signal}).catch(e=>e)
  await new Promise(resolve=>setTimeout(resolve,5));controller.abort()
  assert.equal((await aborted).code,'ERR_CANCELED');held=false;releases.splice(0).forEach(fn=>fn())
  assert.ok((await reader.load(date)).complete)
  reader.clear()
  records=[]
  assert.equal((await reader.load(date)).total,0)
  assert.ok(buildTeacherSummary('Fixture',date,[]).includes('Tidak ada jadwal les hari ini'))
  for(const zone of ['Asia/Makassar','America/Los_Angeles','UTC']){process.env.TZ=zone;assert.equal(d.scheduleDate('2026-12-31T16:00:00Z'),'2027-01-01')}
  for(const status of [401,403,429,500])assert.ok(teacherDashboardError({response:{status}}).error)
  console.log('PASS rejected foreign Teacher data, cancellation/retry, explicit WITA year boundary, genuine empty vs errors, own-session DOM IDs and semantic shared-student cards')
  const utterances=[];let canceled=0,ended=0,errors=''
  const browser={SpeechSynthesisUtterance:class{constructor(text){this.text=text}},speechSynthesis:{getVoices:()=>[{lang:'id-ID'}],cancel:()=>canceled++,speak:u=>utterances.push(u)}}
  assert.equal(speechSupported(browser),true);assert.equal(speechSupported({}),false)
  const playback=readSummary(summary,{onEnd:()=>ended++,onError:e=>{errors=e}},browser)
  assert.equal(utterances[0].lang,'id-ID');assert.equal(utterances[0].text,summary);assert.equal(canceled,1)
  playback.cancel();assert.equal(canceled,2);assert.equal(utterances[0].onend,null);assert.equal(ended,0)
  readSummary(summary,{onError:e=>{errors=e}},browser);utterances[1].onerror({error:'not-allowed'});assert.ok(errors.includes('tidak mengizinkan'))
  readSummary(summary,{onEnd:()=>ended++},browser);utterances[2].onend();assert.equal(ended,1)
  assert.throws(()=>readSummary(summary,{},{}),/belum mendukung/)

  let available=[], notifications=[], listens=0, removes=0, update
  const catalogBrowser={SpeechSynthesisUtterance:browser.SpeechSynthesisUtterance,speechSynthesis:{...browser.speechSynthesis,getVoices:()=>available,addEventListener:(type,fn)=>{assert.equal(type,'voiceschanged');listens++;update=fn},removeEventListener:(type,fn)=>{assert.equal(type,'voiceschanged');assert.equal(fn,update);removes++}}}
  const unsubscribe=observeSpeechVoices(voice=>notifications.push(voice?.lang||null),catalogBrowser)
  assert.deepEqual(notifications,[null]);assert.equal(indonesianVoice(catalogBrowser),null)
  available=[{lang:'en-US'},{lang:'id'},{lang:'id_ID'}];update()
  assert.equal(indonesianVoice(catalogBrowser).lang,'id_ID');assert.deepEqual(notifications,[null,'id_ID']);assert.equal(utterances.length,3,'Voice arrival must never start speech')
  readSummary(summary,{},catalogBrowser);assert.equal(utterances.at(-1).voice.lang,'id_ID')
  unsubscribe();available=[];update();assert.equal(notifications.length,2);assert.equal(listens,1);assert.equal(removes,1)
  let chained=0;const previous=()=>chained++;const fallback={...browser,speechSynthesis:{...browser.speechSynthesis,onvoiceschanged:previous}}
  const off=observeSpeechVoices(()=>{},fallback);fallback.speechSynthesis.onvoiceschanged({});assert.equal(chained,1);off();assert.equal(fallback.speechSynthesis.onvoiceschanged,previous)
  assert.equal(speechSupported({speechSynthesis:{},SpeechSynthesisUtterance:class{}}),false)
  const noVoice={...browser,speechSynthesis:{...browser.speechSynthesis,getVoices:()=>[]}};readSummary(summary,{},noVoice);assert.equal(utterances.at(-1).lang,'id-ID');assert.equal(utterances.at(-1).voice,undefined)
  const badEngine={...browser,speechSynthesis:{...browser.speechSynthesis,speak:()=>{throw Error('Fixture speech failure')}}};assert.throws(()=>readSummary(summary,{},badEngine),/Fixture speech failure/)
  console.log('PASS async voice discovery without autoplay, Indonesian priority, missing-voice fallback, listener cleanup/chaining and synchronous speech failure')
  reader.clear()
  console.log('PASS explicit id-ID speech/voice, no autoplay, cancel/end/error/unsupported callbacks; no external AI or notification calls')
} finally {await vite.close()}
