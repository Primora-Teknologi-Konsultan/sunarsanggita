import assert from 'node:assert/strict'
import { createElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir:'node_modules/.vite-tests', server:{ middlewareMode:true, watch:null }, appType:'custom' })
try {

  const { default: ScheduleCard } = await vite.ssrLoadModule('/src/components/admin/ScheduleCard.jsx')
  const { default: DashboardRequestState } = await vite.ssrLoadModule('/src/components/admin/DashboardRequestState.jsx')
  const { default: Capacity } = await vite.ssrLoadModule('/src/components/admin/schedules/ScheduleCreationCapacity.jsx')
  const { ScheduleDetails } = await vite.ssrLoadModule('/src/components/admin/schedules/DetailScheduleDialog.jsx')
  const { formatSchedulePeriod } = await vite.ssrLoadModule('/src/utils/schedulePresentation.js')
  const { scheduleFormMessage } = await vite.ssrLoadModule('/src/utils/creationCapacity.js')
  const render = element => renderToStaticMarkup(createElement(MemoryRouter,null,element))
  const today='2026-12-15'
  const request={status:'success',data:{complete:true,rows:[],failed:0,limited:0},retry(){}}
  const base={request,instruments:{status:'success',data:[],retry(){}},schedules:[],today,selectedDate:today,onDateChange(){},instrument:'',onInstrumentChange(){}}
  assert.match(render(createElement(ScheduleCard,base)),/Belum ada jadwal hari ini/)
  assert.match(render(createElement(ScheduleCard,{...base,selectedDate:'2026-12-16'})),/Belum ada jadwal besok/)
  assert.match(render(createElement(ScheduleCard,{...base,instrument:'fixture-instrument'})),/Tidak ada jadwal yang sesuai\./)
  assert.match(render(createElement(ScheduleCard,{...base,selectedDate:'2026-12-20'})),/Belum ada jadwal pada tanggal ini/)
  const incomplete=render(createElement(ScheduleCard,{...base,request:{...request,data:{...request.data,complete:false,failed:1}}}))
  assert.match(incomplete,/Daftar ini belum lengkap/)
  assert.doesNotMatch(incomplete,/Belum ada jadwal hari ini/)
  const error=render(createElement(ScheduleCard,{...base,request:{status:'error',error:'Koneksi terputus.',retry(){}}}))
  assert.match(error,/Koneksi terputus/)
  assert.match(error,/Coba Lagi/)
  assert.doesNotMatch(error,/Belum ada jadwal hari ini/)
  assert.match(render(createElement(DashboardRequestState,{request:{status:'loading'},label:'jadwal'})),/role="status"/)
  assert.doesNotMatch(render(createElement(ScheduleCard,base)),/baris yang berhasil dimuat/)
  console.log('PASS natural today/tomorrow/date/filter empty states stay distinct from failed or incomplete data')
  for(const zone of ['UTC','Asia/Jakarta','America/Los_Angeles']){
    process.env.TZ=zone
    assert.match(formatSchedulePeriod('2026-12-07','2026-12-13'),/7.*13 Desember 2026/)
    assert.match(formatSchedulePeriod('2026-12-28','2027-01-03'),/Desember 2026.*Januari 2027/)
    assert.match(formatSchedulePeriod(today,today),/15 Desember 2026/)
  }
  const capacity=render(createElement(Capacity,{form:{locationType:'STUDIO',scheduleType:'recurring'},locked:false,request:{status:'success',data:{summary:{capacity:6,used:5,remaining:1},rows:[{date:today,startTime:'08:00',endTime:'08:30',endDate:today,studio:{used:5,remaining:1}}]},load(){}}}))
  assert.match(capacity,/Lihat rincian kapasitas/)
  assert.doesNotMatch(capacity,/<details[^>]*\bopen/)
  assert.match(capacity,/angka tertinggi/)
  assert.match(capacity,/sisa paling sedikit/)
  assert.match(capacity,/seluruh tanggal pertemuan/)
  assert.match(capacity,/Ketersediaan dapat berubah/)
  assert.match(capacity,/bukan pemesanan tempat Studio/)
  assert.match(capacity,/>5 siswa</)
  assert.match(capacity,/>1 siswa</)
  console.log('PASS compact WITA periods across timezones and collapsed capacity help retains max/min, full-series and non-reservation meaning')
  const schedule={scheduleId:'fixture',date:today,endDate:today,startsAt:today+'T08:00:00+08:00',startTime:'08:00',endTime:'09:00',durationMinutes:60,status:'DIBUKA',locationType:'studio',studio:'Studio Fixture',studioId:'studio-fixture',teacher:'Pengajar Fixture',instrument:'Piano',classUsed:2,classCapacity:3,classRemaining:1,enrollments:[{enrollmentId:'e1',student:'Siswa Pertama',confirmationStatus:'MENUNGGU'},{enrollmentId:'e2',student:'Siswa Kedua',confirmationStatus:'DIKONFIRMASI'}]}
  const detail=render(createElement(ScheduleDetails,{schedule,enrollmentId:'e1',reader:{capacity:async()=>null,history:async()=>[]}}))
  assert.match(detail,/Konfirmasi Siswa/)
  assert.match(detail,/berlaku untuk semua siswa/)
  assert.match(detail,/08:00–08:30 WITA/)
  assert.doesNotMatch(detail.replace(/<[^>]*>/g, ' '),/\b(enrollment|UUID|API|response|integrasi|agregasi)\b/i)
  const technical='API UUID server backend lokal POST GET enrollment slot response'
  assert.doesNotMatch(scheduleFormMessage(technical),/\b(API|UUID|server|backend|POST|GET|enrollment|slot|response)\b/i)
  const original='Ditemukan 2 seri dengan siswa, pengajar, instrumen dan jam yang sesuai, serta 5 sesi pengajar pada periode tersebut. Kecocokan ini belum membuktikan hasil penyimpanan. Periksa tanggal dan seluruh pertemuan di daftar. Penyimpanan ulang tetap dikunci untuk mencegah duplikasi.'
  const uncertain=scheduleFormMessage(original)
  assert.match(uncertain,/2 jadwal berulang dan 5 sesi/)
  assert.match(uncertain,/Hasil penyimpanan belum pasti/)
  assert.match(uncertain,/Jangan simpan ulang/)
  console.log('PASS simple session/student detail copy and technical-error presentation keep uncertainty warnings explicit')
} finally {await vite.close()}
