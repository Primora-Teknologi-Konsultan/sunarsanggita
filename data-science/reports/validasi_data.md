# Laporan Validasi Data

Dihasilkan otomatis oleh `src/ssg_data.py` (`validation_report`). Jangan diedit manual; jalankan ulang notebook 01.

## 1. Jumlah baris

- Baris terisi di 7 sheet per hari: **158**
- Baris penanda/judul blok yang dilewati: **14**
- Di antaranya baris berisi data tetapi kolom pengajar kosong (perlu dicek): **0** []
- Baris Database Siswa dengan `student_id` ganda yang dibuang: **0**
- Sesi hasil cleaning (`jadwal.csv`): **144** (131 reguler, 13 pengganti, 2 trial)
- Baris peserta (`peserta.csv`): **151**; sesi dengan lebih dari 1 peserta: **7**
- Siswa di Database Siswa (`siswa.csv`): **126**
- Baris Follow Up Trial (`trial.csv`): **54**

## 2. Kualitas kolom

- Waktu tidak terbaca: **0** sesi []
- Durasi diasumsikan 60 menit (sel waktu hanya berisi jam mulai): **133** sesi
- Sel waktu berisi revisi dalam kurung: **0** sesi
- Lokasi tidak diketahui: ['RAB-003', 'SAB-022']
- Instrumen tidak diketahui: ['SEN-017', 'JUM-002', 'SAB-002']
- Sesi tanpa nomor HP terbaca (ID siswa hanya dari nama): **0**
- Pengajar di jadwal tetapi tidak ada di sheet Data Pengajar: ['G01', 'G03', 'G11', 'G13', 'G14', 'G16']

## 3. Konsistensi sheet per hari vs sheet 'Siswa Aktif'

Kunci pembanding: (student_id, hari) pada jadwal reguler.

- Cocok di keduanya: **110**
- Hanya di rekap Siswa Aktif: **22**
- Hanya di sheet per hari: **25**

Selisih berarti rekap manual tidak sinkron dengan jadwal harian, atau penulisan nama/nomor berbeda di dua sheet.

## 4. Bentrok jadwal pengajar di data existing

Pasangan sesi dengan pengajar sama, hari sama, dan jam tumpang-tindih:

| hari | pengajar | id_sesi_a | jam_mulai_a | jenis_jadwal_a | cabang_a | id_sesi_b | jam_mulai_b | jenis_jadwal_b | cabang_b |
|---|---|---|---|---|---|---|---|---|---|
| Selasa | G15 | SEL-004 | 15:00 | REGULER | Soka | SEL-005 | 15:00 | REGULER | Soka |
| Jumat | G03 | JUM-003 | 13:30 | REGULER | Jakarta | JUM-004 | 13:30 | REGULER | Jakarta |
| Sabtu | G12 | SAB-002 | 09:30 | REGULER | Visit | SAB-041 | 09:00 | PENGGANTI | Soka |
| Sabtu | G06 | SAB-006 | 10:00 | REGULER | Subita | SAB-044 | 10:00 | PENGGANTI | Subita |
| Sabtu | G15 | SAB-009 | 09:30 | REGULER | Soka | SAB-010 | 10:00 | REGULER | Soka |
| Sabtu | G01 | SAB-011 | 09:00 | REGULER | Soka | SAB-042 | 09:00 | PENGGANTI | Soka |


## 5. Jam mengajar vs rekap historis SOP BAB 10.3

Jam per minggu dihitung dari sesi reguler non-trial; kelas bersama dihitung satu kali. Periode rekap SOP tidak disebutkan, jadi estimasi 4 minggu hanya pembanding kasar.

| pengajar | jam_rekap_sop | jam_per_minggu | estimasi_4_minggu |
|---|---|---|---|
| G01 | 31.0 | 17.0 | 68.0 |
| G02 | 24.0 | 20.0 | 80.0 |
| G03 | - | 2.0 | 8.0 |
| G04 | 12.0 | 5.0 | 20.0 |
| G06 | 14.0 | 12.0 | 48.0 |
| G11 | 12.0 | 6.7 | 26.8 |
| G12 | 40.0 | 22.0 | 88.0 |
| G13 | 30.0 | 13.0 | 52.0 |
| G14 | 2.0 | 1.0 | 4.0 |
| G15 | 42.0 | 33.0 | 132.0 |
| G16 | 3.0 | 3.0 | 12.0 |
