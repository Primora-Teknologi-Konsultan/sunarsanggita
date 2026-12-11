import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
const vite=await createServer({cacheDir:'node_modules/.vite-tests',server:{middlewareMode:true,watch:null},appType:'custom'})
try{
 const {ScheduleDetails}=await vite.ssrLoadModule('/src/components/admin/schedules/DetailScheduleDialog.jsx')
 const {Button}=await vite.ssrLoadModule('/src/components/ui/button.jsx')
 const reader={capacity:async()=>null,history:async()=>[]}
 const schedule={scheduleId:'fixture-session',seriesId:'fixture-series',date:'2044-06-01',endDate:'2044-06-01',startsAt:'2044-06-01T08:00:00+08:00',endsAt:'2044-06-01T09:00:00+08:00',updatedAt:'2044-01-01T00:00:00+08:00',startTime:'08:00',endTime:'09:00',durationMinutes:60,status:'DIBUKA',teacherId:'t1',teacher:'Pengajar Fixture',instrumentId:'i1',instrument:'Piano',studioId:'s1',studio:'Studio Fixture',locationType:'studio',classUsed:2,classCapacity:4,classRemaining:2,enrollments:[{enrollmentId:'e1',studentId:'s1',student:'Peserta Pertama',confirmationStatus:'MENUNGGU'},{enrollmentId:'e2',studentId:'s2',student:'Peserta Kedua',confirmationStatus:'DIKONFIRMASI'},{enrollmentId:'e3',studentId:'s3',student:'Peserta Sebelumnya',confirmationStatus:'DIBATALKAN'}]}
 const html=renderToStaticMarkup(createElement(ScheduleDetails,{schedule,enrollmentId:'e1',reader,participantActions:createElement('button',null,'Tambah Siswa Uji')}))
 const main=html.split('<section class="schedule-session-roster"')[0],roster=html.split('<section class="schedule-session-roster"')[1].split('</section>')[0]
 for(const label of ['Jenis Jadwal','Instrumen','Pengajar','Tanggal','Jam','Durasi','Studio/Lokasi','Status Jadwal'])assert.ok(main.includes('<dt>'+label+'</dt>'))
 for(const label of ['Nama Siswa','Status Pendaftaran','Konfirmasi Siswa','Kapasitas Kelas'])assert.ok(!main.includes('<dt>'+label+'</dt>'))
 for(const name of ['Peserta Pertama','Peserta Kedua','Peserta Sebelumnya'])assert.equal(html.split(name).length-1,1,'Participant information must appear only in the roster')
 assert.match(roster,/2 dari 4 tempat terisi\. Tersedia 2 tempat/)
 assert.match(roster,/Tambah Siswa Uji/)
 assert.match(roster,/Status Pendaftaran<\/dt><dd>Aktif/)
 assert.match(roster,/Konfirmasi Siswa<\/dt><dd>Menunggu/)
 assert.match(roster,/Konfirmasi Siswa<\/dt><dd>Dikonfirmasi/)
 assert.match(roster,/Status Pendaftaran<\/dt><dd>Dibatalkan/)
 assert.equal((html.match(/class="schedule-participant-selected"/g)||[]).length,1)
 assert.equal((html.match(/class="schedule-roster-capacity"/g)||[]).length,1)
 assert.match(html,/Kapasitas Studio/);assert.match(html,/08:00–08:30 WITA/)
 assert.match(html,/<details class="schedule-inactive-participants"/)
 assert.match(html,/<details class="schedule-api-history schedule-disclosure"/)
 assert.ok(!/<details[^>]*\bopen/.test(html))
 assert.ok(!/Batalkan Siswa|pembaruan layanan/.test(html))
 const visit=renderToStaticMarkup(createElement(ScheduleDetails,{schedule:{...schedule,locationType:'visit',studioId:null,visitAddress:'Alamat Visit Fixture',locationNotes:'Masuk pintu samping'},enrollmentId:'e1',reader}))
 assert.match(visit,/Alamat Visit Fixture/);assert.match(visit,/Masuk pintu samping/);assert.match(visit,/Visit tidak memakai tempat Studio/)
 const canceled=renderToStaticMarkup(createElement(ScheduleDetails,{schedule:{...schedule,status:'DIBATALKAN'},enrollmentId:null,reader}))
 assert.match(canceled,/Tidak ada peserta aktif/);assert.match(canceled,/Riwayat Peserta \(3\)/);assert.match(canceled,/Sesi dibatalkan/);assert.match(canceled,/Konfirmasi Siswa<\/dt><dd>Menunggu/)
 const plain=renderToStaticMarkup(createElement(Button,{className:'existing-class'},'Lama'))
 assert.ok(!plain.includes('ui-button-default'));assert.ok(plain.includes('existing-class'))
 const danger=renderToStaticMarkup(createElement(Button,{variant:'destructive'},'Batalkan Sesi'))
 assert.match(danger,/data-variant="destructive"/);assert.match(danger,/ui-button-destructive/);assert.match(danger,/>Batalkan Sesi</)
 const busy=renderToStaticMarkup(createElement(Button,{variant:'default',loading:true,loadingText:'Menyimpan...'},'Simpan'))
 assert.match(busy,/disabled=""/);assert.match(busy,/aria-busy="true"/);assert.match(busy,/aria-hidden="true"/)
 console.log('PASS original detail fields preserved, participant-only identity/status/confirmation and actions, single class quota, separate physical interval, collapsed histories, Studio/Visit notes and unchanged cancellation semantics')
 console.log('PASS opt-in shared button variants, unchanged legacy button styling, semantic text and accessible loading')
}finally{await vite.close()}
