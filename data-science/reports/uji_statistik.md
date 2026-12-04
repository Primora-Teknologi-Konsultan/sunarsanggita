# Uji Statistik Temuan

_Dihasilkan otomatis oleh `scripts/uji_statistik.R` (base R). Jangan diedit manual._

Sumber: `data/clean/*.csv` (dianonimkan). Tingkat signifikansi α = 0.05. Data kecil, jadi hasil tidak signifikan berarti **belum ada bukti**, bukan bukti bahwa tidak ada perbedaan.

## Ringkasan

| Temuan | Uji | Hasil | Kesimpulan |
|---|---|---|---|
| 2. Akhir pekan paling padat | Chi-square goodness of fit (sesi merata di 7 hari?) | χ² = 28.8, df = 6, p = <0.001 | signifikan (p < 0,05): sesi tidak merata; Sabtu+Minggu = 48% sesi |
| 7. OFF drum/gitar lebih tinggi dari keyboard | Fisher exact 3×2 | p = 0.18 | tidak signifikan (p ≥ 0,05): selisih belum bisa disimpulkan |
| 7. Siswa yang punya saudara lebih jarang OFF | Fisher exact 2×2 | odds ratio = 0.78, p = 0.65 | tidak signifikan (p ≥ 0,05) |
| 8. Konversi trial | Interval kepercayaan 95% (binomial eksak) | 19% (10 dari 54), CI 9%–31% | Perkiraan kasar; rentang lebar |
| 8. Trial tanpa hasil akhir | Interval kepercayaan 95% (binomial eksak) | 76%, CI 62%–87% | Masalah pencatatan follow-up nyata |

## Detail

### Sesi reguler per hari

| Hari | Sesi |
|---|---|
| Senin | 10 |
| Selasa | 12 |
| Rabu | 19 |
| Kamis | 16 |
| Jumat | 11 |
| Sabtu | 35 |
| Minggu | 28 |

### Status siswa per instrumen

|  | ACTIVE | OFF | persen_off |
| --- | --- | --- | --- |
| Keyboard | 67 | 27 | 29% |
| Drum | 9 | 7 | 44% |
| Gitar | 7 | 7 | 50% |

### Status siswa per ukuran keluarga

|  | ACTIVE | OFF | persen_off |
| --- | --- | --- | --- |
| sendiri | 64 | 33 | 34% |
| punya saudara di SSG | 20 | 8 | 29% |

## Cek silang dengan notebook 02

Angka berikut dihitung ulang secara independen di R dan harus sama dengan `notebooks/02_analysis.ipynb` dan `reports/temuan_rekomendasi.md`.

| Angka | Hasil R |
|---|---|
| Sesi reguler per minggu | 131 |
| Jam mengajar per minggu (reguler, tanpa trial) | 134.666666666667 |
| Porsi sesi reguler di Soka | 78% |
| Proporsi OFF di Database Siswa | 33% |

## Keterbatasan

- Database Siswa didominasi siswa keyboard; kelompok drum dan gitar kecil sehingga daya uji rendah.
- Beberapa uji dilakukan sekaligus tanpa koreksi multiple testing; perlakukan p-value sebagai indikasi.
- `terdaftar_reguler` adalah inferensi dari jadwal, bukan hasil follow-up yang tercatat.
