# Uji statistik untuk temuan di reports/temuan_rekomendasi.md.
# Hanya base R (tanpa paket tambahan) dan hanya membaca data/clean/*.csv yang sudah dianonimkan.
# Logika cleaning tetap di src/ssg_data.py; skrip ini tidak menghitung ulang kepadatan atau beban pengajar.
#
# Jalankan dari folder data-science:
#   "C:/Program Files/R/R-4.5.2/bin/Rscript.exe" scripts/uji_statistik.R
# Output: reports/uji_statistik.md

args <- commandArgs(trailingOnly = FALSE)
script <- sub("^--file=", "", args[grep("^--file=", args)])
root <- if (length(script)) normalizePath(file.path(dirname(script), "..")) else getwd()

baca <- function(nama) read.csv(file.path(root, "data", "clean", nama), stringsAsFactors = FALSE)
jadwal <- baca("jadwal.csv")
siswa <- baca("siswa.csv")
trial <- baca("trial.csv")
jadwal$is_trial <- as.logical(jadwal$is_trial)
trial$terdaftar_reguler <- as.logical(trial$terdaftar_reguler)

ALPHA <- 0.05
hari_urut <- c("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")
reguler <- jadwal[jadwal$jenis_jadwal == "REGULER", ]
status <- siswa[siswa$status %in% c("ACTIVE", "OFF"), ]

p_teks <- function(p) format.pval(p, digits = 2, eps = 0.001)
kesimpulan <- function(p) if (p < ALPHA) "signifikan (p < 0,05)" else "tidak signifikan (p ≥ 0,05)"
persen <- function(x) sprintf("%.0f%%", 100 * x)

md_tabel <- function(tab) {
  tab <- as.data.frame.matrix(tab)
  kepala <- c("", colnames(tab))
  baris <- vapply(seq_len(nrow(tab)), function(i) paste(c(rownames(tab)[i], tab[i, ]), collapse = " | "), "")
  c(paste("|", paste(kepala, collapse = " | "), "|"),
    paste("|", paste(rep("---", length(kepala)), collapse = " | "), "|"),
    paste("|", baris, "|"))
}

tambah_persen_off <- function(tab) cbind(tab, persen_off = persen(tab[, "OFF"] / rowSums(tab)))

# ---------------------------------------------------------------- Uji 1: sesi merata antarhari?
per_hari <- table(factor(reguler$hari, levels = hari_urut))
u1 <- chisq.test(per_hari)
akhir_pekan <- sum(per_hari[c("Sabtu", "Minggu")]) / sum(per_hari)

# ---------------------------------------------------------------- Uji 2: status OFF vs instrumen
inst <- status[status$instrumen_utama %in% c("Keyboard", "Drum", "Gitar"), ]
tab_inst <- table(factor(inst$instrumen_utama, levels = c("Keyboard", "Drum", "Gitar")), inst$status)
u2 <- fisher.test(tab_inst)

# ---------------------------------------------------------------- Uji 3: status OFF vs punya saudara
status$keluarga <- ifelse(status$ukuran_keluarga >= 2, "punya saudara di SSG", "sendiri")
tab_kel <- table(factor(status$keluarga, levels = c("sendiri", "punya saudara di SSG")), status$status)
u3 <- fisher.test(tab_kel)

# ---------------------------------------------------------------- Uji 4: interval kepercayaan konversi trial
n_reg <- sum(trial$terdaftar_reguler)
u4 <- binom.test(n_reg, nrow(trial))
tanpa_hasil <- mean(trial$hasil_tercatat %in% c("KOSONG", "MASIH_TRIAL"))
u4b <- binom.test(sum(trial$hasil_tercatat %in% c("KOSONG", "MASIH_TRIAL")), nrow(trial))

# ---------------------------------------------------------------- Cek silang angka dengan notebook 02
non_trial <- reguler[!reguler$is_trial, ]
cek <- data.frame(
  angka = c("Sesi reguler per minggu", "Jam mengajar per minggu (reguler, tanpa trial)",
            "Porsi sesi reguler di Soka", "Proporsi OFF di Database Siswa"),
  hasil_R = c(nrow(reguler), sum(non_trial$durasi_menit, na.rm = TRUE) / 60,
              persen(mean(reguler$cabang == "Soka")), persen(mean(status$status == "OFF")))
)

ci <- function(u) sprintf("%s–%s", persen(u$conf.int[1]), persen(u$conf.int[2]))

laporan <- c(
  "# Uji Statistik Temuan",
  "",
  "_Dihasilkan otomatis oleh `scripts/uji_statistik.R` (base R). Jangan diedit manual._",
  "",
  sprintf("Sumber: `data/clean/*.csv` (dianonimkan). Tingkat signifikansi α = %s. Data kecil, jadi hasil tidak signifikan berarti **belum ada bukti**, bukan bukti bahwa tidak ada perbedaan.", ALPHA),
  "",
  "## Ringkasan",
  "",
  "| Temuan | Uji | Hasil | Kesimpulan |",
  "|---|---|---|---|",
  sprintf("| 2. Akhir pekan paling padat | Chi-square goodness of fit (sesi merata di 7 hari?) | χ² = %.1f, df = %d, p = %s | %s: sesi tidak merata; Sabtu+Minggu = %s sesi |",
          u1$statistic, u1$parameter, p_teks(u1$p.value), kesimpulan(u1$p.value), persen(akhir_pekan)),
  sprintf("| 7. OFF drum/gitar lebih tinggi dari keyboard | Fisher exact 3×2 | p = %s | %s: selisih belum bisa disimpulkan |",
          p_teks(u2$p.value), kesimpulan(u2$p.value)),
  sprintf("| 7. Siswa yang punya saudara lebih jarang OFF | Fisher exact 2×2 | odds ratio = %.2f, p = %s | %s |",
          u3$estimate, p_teks(u3$p.value), kesimpulan(u3$p.value)),
  sprintf("| 8. Konversi trial | Interval kepercayaan 95%% (binomial eksak) | %s (%d dari %d), CI %s | Perkiraan kasar; rentang lebar |",
          persen(u4$estimate), n_reg, nrow(trial), ci(u4)),
  sprintf("| 8. Trial tanpa hasil akhir | Interval kepercayaan 95%% (binomial eksak) | %s, CI %s | Masalah pencatatan follow-up nyata |",
          persen(tanpa_hasil), ci(u4b)),
  "",
  "## Detail",
  "",
  "### Sesi reguler per hari",
  "",
  "| Hari | Sesi |", "|---|---|",
  sprintf("| %s | %d |", names(per_hari), as.integer(per_hari)),
  "",
  "### Status siswa per instrumen",
  "",
  md_tabel(tambah_persen_off(tab_inst)),
  "",
  "### Status siswa per ukuran keluarga",
  "",
  md_tabel(tambah_persen_off(tab_kel)),
  "",
  "## Cek silang dengan notebook 02",
  "",
  "Angka berikut dihitung ulang secara independen di R dan harus sama dengan `notebooks/02_analysis.ipynb` dan `reports/temuan_rekomendasi.md`.",
  "",
  "| Angka | Hasil R |", "|---|---|",
  sprintf("| %s | %s |", cek$angka, cek$hasil_R),
  "",
  "## Keterbatasan",
  "",
  "- Database Siswa didominasi siswa keyboard; kelompok drum dan gitar kecil sehingga daya uji rendah.",
  "- Beberapa uji dilakukan sekaligus tanpa koreksi multiple testing; perlakukan p-value sebagai indikasi.",
  "- `terdaftar_reguler` adalah inferensi dari jadwal, bukan hasil follow-up yang tercatat."
)

out <- file.path(root, "reports", "uji_statistik.md")
con <- file(out, encoding = "UTF-8"); writeLines(laporan, con); close(con)
cat("tulis", out, "\n")
