# Temuan dan Rekomendasi Data Science

**Sumber:** spreadsheet "Jadwal Siswa Sunar Sanggita" (jadwal mingguan, Database Siswa, Follow Up Trial, Data Pengajar), dianonimkan. Detail perhitungan ada di `notebooks/02_analysis.ipynb`; pemeriksaan data di `reports/validasi_data.md`; uji statistik di `reports/uji_statistik.md`.

**Cakupan data:** 131 sesi reguler per minggu (ditambah 13 jadwal pengganti), 127 siswa di jadwal, 125 siswa berstatus di Database Siswa, dan 54 baris trial. Data berupa jadwal mingguan, bukan riwayat kehadiran.

## Ringkasan

| # | Temuan | Rekomendasi untuk aplikasi |
|---|---|---|
| 1 | Cabang Soka menampung 78% sesi. Sekitar sepertiga interval 30 menit di Soka (32 dari 101) punya lebih dari 2 sesi bersamaan (puncak 4 sesi: Rabu 15.00, Sabtu 17.00 dan 17.30; paling sering jam 17.00 dengan 10 interval, serta Minggu pagi sampai siang pukul 09.00-13.00), padahal sheet ketersediaan SOKA hanya mencatat 2 studio. | Konfirmasi jumlah ruang nyata per cabang ke PIC, lalu jadikan batas kuota ruang yang dicek saat menyimpan jadwal. |
| 2 | Akhir pekan paling padat: Sabtu dan Minggu = 48% sesi mingguan; sebaran antarhari tidak merata secara signifikan (chi-square, p < 0,001). Jam mulai terpadat 17.00, lalu 15.00 dan 16.00. | Prioritaskan validasi kapasitas dan pengingat di slot akhir pekan dan sore hari. Tawarkan slot kosong di hari kerja pagi/siang untuk siswa baru. |
| 3 | Beban mengajar timpang: 3 pengajar memegang 56% dari 134,7 jam mengajar per minggu. Pengajar dengan beban terbesar mengajar 33 jam dalam 7 hari. | Tampilkan beban per pengajar di dasbor admin. Saat menambah siswa, sarankan pengajar dengan beban lebih rendah untuk instrumen yang sama. |
| 4 | Data manual memuat 6 pasang sesi bentrok untuk pengajar yang sama. 3 pasang antar-jadwal reguler (jam sama persis, kemungkinan kelas bersama yang ditulis dua baris, atau tumpang-tindih karena durasi tidak tercatat). 3 pasang jadwal pengganti yang menimpa jadwal reguler pengajar yang sama, tanpa penanda sesi mana yang diganti. | Bukti nyata kebutuhan validasi bentrok di backend. Kelas bersama dicatat sebagai satu sesi dengan beberapa peserta; jadwal pengganti harus menandai sesi reguler yang dibatalkan. |
| 5 | 133 dari 144 sel waktu hanya berisi jam mulai; durasi sebenarnya tidak tercatat. Ada juga sesi 30, 40, dan 120 menit. | Aplikasi wajib menyimpan jam selesai/durasi, dan menerima durasi 30 menit (lihat issue #2, poin 3). |
| 6 | Rekap Siswa Aktif tidak sinkron dengan sheet per hari: 22 entri hanya ada di rekap, 25 hanya ada di sheet harian. | Satu sumber data: rekap siswa aktif dihitung dari jadwal, bukan diketik ulang. |
| 7 | Sekitar sepertiga siswa (33%) di Database Siswa berstatus OFF. Proporsi OFF drum (44%) dan gitar (50%) lebih tinggi daripada keyboard (29%), tetapi selisihnya tidak signifikan (Fisher exact, p = 0,18) karena jumlah siswa drum/gitar kecil. Tanggal mulai/berhenti dan alasan berhenti tidak tercatat. | Catat status dan riwayat status siswa (CALON, TRIAL, AKTIF, CUTI, BERHENTI, …) beserta tanggal dan alasan, agar retensi bisa diukur. |
| 8 | 19% siswa trial ditemukan di jadwal reguler (CI 95%: 9–31%), tetapi 76% baris trial (CI 95%: 62–87%) tidak punya hasil akhir yang tercatat, termasuk sebagian yang sebenarnya sudah reguler. | Status trial di tabel siswa (keputusan tim) dan pengingat follow-up trial yang belum diputuskan. |
| 9 | Model churn baseline (Logistic Regression, Random Forest) tidak lebih baik daripada baseline "tandai semua": F1 kelas OFF 0,38 vs 0,48, balanced accuracy ≈ 0,5. | Belum layak dijadikan fitur. Kumpulkan data kehadiran dan riwayat status minimal satu semester, lalu latih ulang dengan fitur perilaku (absen, tidak memberi kabar, paket habis). |
| 10 | Jam per minggu hasil hitungan mendekati rekap historis SOP BAB 10.3 untuk beberapa pengajar (mis. G16 3 vs 3, G06 12 vs 14, G02 20 vs 24), tetapi berselisih besar untuk yang lain (G12 22 vs 40, G13 13 vs 30). | Rekap SOP kemungkinan berbasis mingguan dan mencakup sesi di luar sheet ini (mis. cabang lain atau kelas tambahan). Cocokkan dengan PIC sebelum dipakai sebagai acuan honor. |

## Yang perlu dikonfirmasi ke PIC

1. Jumlah ruang nyata di setiap cabang, terutama Soka (temuan 1).
2. Durasi standar sesi bila tidak ditulis (asumsi analisis: 60 menit).
3. Periode rekap jam guru di SOP BAB 10.3 (temuan 10).
4. Apakah boleh memakai contoh pesan WhatsApp asli (dianonimkan) untuk melengkapi dataset intent.

## Keterbatasan

- Jadwal adalah potret satu periode; tidak menggambarkan perubahan dari minggu ke minggu.
- Durasi sebagian besar sesi adalah asumsi, sehingga angka kepadatan dan jam mengajar bisa sedikit berbeda dari kenyataan.
- Database Siswa didominasi siswa keyboard; perbandingan antarinstrumen belum representatif.
- ID siswa bergantung pada penulisan nama dan nomor yang sama di setiap sheet.
