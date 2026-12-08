import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite=await createServer({ cacheDir: 'node_modules/.vite-tests',server:{middlewareMode:true,watch:null},appType:'custom'})
try {
 const {recurringDates}=await vite.ssrLoadModule('/src/services/recurringSchedules.js')
 const {creationCapacityContext}=await vite.ssrLoadModule('/src/utils/creationCapacity.js')
 for(const zone of ['UTC','Asia/Jakarta','America/Los_Angeles']){
  process.env.TZ=zone
  assert.deepEqual(recurringDates({date:'2026-12-15',untilDate:'2026-12-29'}),['2026-12-15','2026-12-22','2026-12-29'])
  assert.deepEqual(recurringDates({date:'2026-12-29',untilDate:'2027-01-12'}),['2026-12-29','2027-01-05','2027-01-12'])
  assert.equal(recurringDates({date:'2026-12-15',untilDate:'2027-12-16'}).length,53)
  for(const untilDate of ['2026-12-14','2027-12-17','2026-02-30',''])assert.deepEqual(recurringDates({date:'2026-12-15',untilDate}),[])
 }
 const form={date:'2026-12-15',untilDate:'2026-12-29',scheduleType:'recurring',locationType:'STUDIO',studioId:'fixture',startTime:'23:30',durationMinutes:'120'}
 const context=JSON.parse(creationCapacityContext(form,{id:'fixture',isActive:true,maxCapacity:6}))
 assert.equal(context.dates.length,3)
 assert.equal(creationCapacityContext({...form,untilDate:''},{id:'fixture',isActive:true,maxCapacity:6}),'')
 console.log('PASS inclusive weekly dates, 366-day/53-session bound, year change, invalid periods, explicit WITA across device zones and whole-series preview context')
}finally{await vite.close()}
