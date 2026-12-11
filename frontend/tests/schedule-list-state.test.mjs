import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: 'node_modules/.vite-tests', server: { middlewareMode: true, watch: null }, appType: 'custom' })
try {
 const s=await vite.ssrLoadModule('/src/services/schedules.js')
 const d=await vite.ssrLoadModule('/src/utils/scheduleDates.js')
 const {paginateItems}=await vite.ssrLoadModule('/src/utils/pagination.js')
 const {ScheduleDetails}=await vite.ssrLoadModule('/src/components/admin/schedules/DetailScheduleDialog.jsx')
 const id=n=>'b3000000-0000-4000-8000-'+String(n).padStart(12,'0')
 const enrollment=(n,scheduleId,status)=>({id:id(100+n),studentId:id(200+n),student:{id:id(200+n),name:n===1?'Siswa Pindah Fixture':'Peserta Tetap Fixture'},scheduleId,confirmationStatus:status})
 const raw=(n,date,enrollments)=>({id:id(n),startsAt:date+'T08:00:00+08:00',endsAt:date+'T09:00:00+08:00',updatedAt:date+'T00:00:00+08:00',status:'DIBUKA',capacity:6,teacherId:id(90),teacher:{id:id(90),user:{name:'Pengajar Fixture'}},instrumentId:id(91),instrument:{id:id(91),name:'Piano'},locationType:'STUDIO',studioId:id(92),studio:{id:id(92),name:'Studio Fixture'},_count:{enrollments:enrollments.filter(e=>e.confirmationStatus!=='DIBATALKAN').length},enrollments})
 const source=s.scheduleFromApi(raw(1,'2026-12-16',[enrollment(1,id(1),'DIBATALKAN'),enrollment(2,id(1),'DIKONFIRMASI')]),true)
 const target=s.scheduleFromApi(raw(2,'2026-12-17',[enrollment(1,id(2),'MENUNGGU')]),true)
 const rows=[...s.enrollmentRows(source),...s.enrollmentRows(target)]
 assert.equal(rows.length,2)
 assert.equal(rows.filter(e=>e.studentId===id(201)).length,1)
 assert.equal(rows.find(e=>e.studentId===id(201)).scheduleId,target.scheduleId)
 assert.equal(source.enrollments.length,2)
 assert.equal(source.classUsed,1);assert.equal(source.classRemaining,5)
 assert.equal(target.classUsed,1);assert.equal(target.classRemaining,5)
 for(const confirmationStatus of ['MENUNGGU','DIKONFIRMASI'])assert.equal(s.isActiveScheduleEnrollment({confirmationStatus}),true)
 for(const confirmationStatus of ['DIBATALKAN','UNKNOWN',undefined])assert.equal(s.isActiveScheduleEnrollment({confirmationStatus}),false)
 const allFilters={day:null,studio:'',instrument:'',search:'Siswa Pindah'}
 assert.equal(s.filterApiScheduleRows(rows,allFilters).length,1)
 assert.equal(s.filterApiScheduleRows(rows,{...allFilters,day:3}).length,0)
 assert.equal(s.filterApiScheduleRows(rows,{...allFilters,day:4}).length,1)
 const canceledRaw={...s.enrollmentRows(target)[0],confirmationStatus:'DIBATALKAN'}
 assert.equal(s.filterApiScheduleRows([canceledRaw],allFilters).length,0)
 const emptySource=s.scheduleFromApi(raw(1,'2026-12-16',[enrollment(1,id(1),'DIBATALKAN')]),true)
 const emptyRows=s.enrollmentRows(emptySource)
 assert.equal(emptyRows.length,1);assert.equal(emptyRows[0].rowType,'empty')
 assert.equal(emptyRows[0].scheduleId,source.scheduleId);assert.equal(emptyRows[0].enrollmentId,null);assert.equal(emptyRows[0].studentId,null)
 assert.equal(emptySource.classUsed,0);assert.equal(emptySource.classRemaining,6)
 assert.equal(s.filterApiScheduleRows(emptyRows,allFilters).length,0)
 assert.equal(s.filterApiScheduleRows(emptyRows,{...allFilters,search:'Pengajar Fixture'}).length,1)
 assert.equal(s.apiScheduleStatistics([emptySource,target],'2026-12-16').total,2,'Empty open source remains a session')
 const page=paginateItems(s.filterApiScheduleRows(rows,allFilters),9,6)
 assert.equal(page.total,1);assert.equal(page.rows.length,1)
 const reader={capacity:async()=>null,history:async()=>[]}
 const html=renderToStaticMarkup(createElement(ScheduleDetails,{schedule:source,enrollmentId:id(102),reader}))
 const beforeHistory=html.split('<details class="schedule-inactive-participants"')[0]
 assert.ok(!beforeHistory.includes('Siswa Pindah Fixture'))
 assert.match(beforeHistory,/Peserta Tetap Fixture/)
 assert.match(html,/Riwayat Peserta \(1\)/)
 assert.match(html,/Siswa Pindah Fixture/);assert.match(html,/Status Pendaftaran<\/dt><dd>Dibatalkan/)
 assert.ok(!/<details[^>]*\bopen/.test(html))
 const noActive=renderToStaticMarkup(createElement(ScheduleDetails,{schedule:emptySource,enrollmentId:null,reader}))
 assert.match(noActive,/Belum ada peserta aktif/)
 assert.match(noActive,/Riwayat Peserta/)
 console.log('PASS transferred source excluded from main/search/pagination/actions, destination active, empty open sessions retained, slot statistics and capacity correct, inactive enrollment preserved in collapsed participant history')
 for(const zone of ['Asia/Makassar','America/Los_Angeles','Pacific/Honolulu']){
  process.env.TZ=zone
  assert.equal(d.scheduleDateForWeekday('2026-12-18',3),'2026-12-16')
  assert.equal(d.scheduleDateForWeekday('2026-12-18',4),'2026-12-17')
  assert.equal(d.scheduleDateForWeekday('2026-12-18',0),'2026-12-20')
  assert.equal(d.scheduleDateForWeekday('2026-12-31',1),'2026-12-28')
  assert.equal(d.scheduleDateForWeekday('2026-12-31',0),'2027-01-03')
  assert.equal(d.scheduleDateForWeekday('2028-02-29',2),'2028-02-29')
 }
 assert.throws(()=>d.scheduleDateForWeekday('2026-02-30',1));assert.throws(()=>d.scheduleDateForWeekday('2026-12-18',7))
 console.log('PASS picker/weekday synchronization helper, Monday/Sunday and year/leap-day boundaries in explicit WITA independent of device timezone')
} finally {await vite.close()}
