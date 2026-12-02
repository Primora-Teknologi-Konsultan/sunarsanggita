from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


OUTPUT = Path(__file__).resolve().parents[1] / "Database_Sunar_Sanggita_Revisi_Final.docx"


def shade(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_text(cell, value, bold=False, color=None):
    cell.text = ""
    p = cell.paragraphs[0]
    r = p.add_run(str(value))
    r.bold = bold
    r.font.name = "Inter"
    r.font.size = Pt(9)
    if color:
        r.font.color.rgb = RGBColor(*color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def add_table(doc, columns, rows, widths=None):
    table = doc.add_table(rows=1, cols=len(columns))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    for i, title in enumerate(columns):
        set_cell_text(table.rows[0].cells[i], title, bold=True, color=(255, 255, 255))
        shade(table.rows[0].cells[i], "244B5A")
        if widths:
            table.rows[0].cells[i].width = Cm(widths[i])
    for row in rows:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            set_cell_text(cells[i], value)
            if widths:
                cells[i].width = Cm(widths[i])
    doc.add_paragraph()
    return table


def add_heading(doc, text, level=1):
    p = doc.add_heading(text, level=level)
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(5)
    return p


def add_bullets(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        p.add_run(item)


def add_numbered(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Number")
        p.add_run(item)


TABLES = [
    ("1. pengguna", "Wajib", "Akun untuk admin dan pengajar. Orang tua/murid tidak perlu login pada MVP.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas akun"),
        ("nama", "VARCHAR(100)", "NOT NULL", "Nama pengguna"),
        ("email", "VARCHAR(255)", "UNIQUE, NOT NULL", "Email untuk login"),
        ("password_hash", "VARCHAR(255)", "NOT NULL", "Hash Argon2/bcrypt; bukan password asli"),
        ("peran", "VARCHAR(20)", "NOT NULL, CHECK", "admin atau pengajar"),
        ("is_aktif", "BOOLEAN", "NOT NULL DEFAULT TRUE", "Status akses akun"),
        ("created_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu dibuat"),
        ("updated_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu diperbarui"),
    ]),
    ("2. pengajar", "Wajib", "Profil operasional pengajar yang terhubung satu-ke-satu dengan akun.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas pengajar"),
        ("pengguna_id", "UUID", "FK pengguna(id), UNIQUE, NOT NULL", "Akun pengajar"),
        ("no_whatsapp", "VARCHAR(20)", "NOT NULL", "Format internasional, misalnya 628..."),
        ("is_aktif", "BOOLEAN", "NOT NULL DEFAULT TRUE", "Boleh menerima jadwal"),
    ]),
    ("3. instrumen", "Wajib", "Master instrumen les.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas instrumen"),
        ("nama", "VARCHAR(100)", "UNIQUE, NOT NULL", "Contoh: Piano, Gitar"),
        ("is_aktif", "BOOLEAN", "NOT NULL DEFAULT TRUE", "Status master"),
    ]),
    ("4. pengajar_instrumen", "Wajib", "Relasi banyak-ke-banyak antara pengajar dan instrumen.", [
        ("pengajar_id", "UUID", "PK gabungan, FK pengajar(id)", "Pengajar"),
        ("instrumen_id", "UUID", "PK gabungan, FK instrumen(id)", "Instrumen yang dikuasai"),
    ]),
    ("5. studio", "Wajib", "Lokasi rumah/studio pengajar dan kapasitas fisiknya.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas studio"),
        ("nama", "VARCHAR(100)", "UNIQUE, NOT NULL", "Nama studio"),
        ("alamat", "TEXT", "NOT NULL", "Alamat studio"),
        ("kapasitas_maks", "INTEGER", "NOT NULL, CHECK > 0", "Batas fisik ruangan"),
        ("is_aktif", "BOOLEAN", "NOT NULL DEFAULT TRUE", "Boleh digunakan"),
        ("created_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu dibuat"),
        ("updated_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu diperbarui"),
    ]),
    ("6. wali", "Wajib", "Data kontak orang tua/wali untuk konfirmasi dan pengingat.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas wali"),
        ("nama", "VARCHAR(100)", "NOT NULL", "Nama wali"),
        ("no_whatsapp", "VARCHAR(20)", "NOT NULL", "Nomor penerima notifikasi"),
        ("created_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu dibuat"),
        ("updated_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu diperbarui"),
    ]),
    ("7. siswa", "Wajib", "Data siswa yang mengikuti les.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas siswa"),
        ("wali_id", "UUID", "FK wali(id), NOT NULL", "Wali siswa"),
        ("nama", "VARCHAR(100)", "NOT NULL", "Nama siswa"),
        ("status", "VARCHAR(20)", "NOT NULL DEFAULT 'aktif', CHECK", "aktif atau nonaktif"),
        ("created_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu dibuat"),
        ("updated_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu diperbarui"),
    ]),
    ("8. slot_jadwal", "Wajib", "Satu sesi les. Waktu disimpan sebagai rentang TIMESTAMPTZ agar validasi bentrokan lebih sederhana dan aman zona waktu.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas slot"),
        ("pengajar_id", "UUID", "FK pengajar(id), NOT NULL", "Pengajar sesi"),
        ("instrumen_id", "UUID", "FK instrumen(id), NOT NULL", "Instrumen sesi"),
        ("studio_id", "UUID", "FK studio(id), NOT NULL", "Lokasi sesi MVP"),
        ("waktu_mulai", "TIMESTAMPTZ", "NOT NULL", "Awal sesi"),
        ("waktu_selesai", "TIMESTAMPTZ", "NOT NULL, CHECK > waktu_mulai", "Akhir sesi"),
        ("kapasitas", "INTEGER", "NOT NULL, CHECK > 0", "Tidak boleh melebihi kapasitas studio"),
        ("status", "VARCHAR(20)", "NOT NULL DEFAULT 'dibuka', CHECK", "dibuka, ditutup, dibatalkan, selesai"),
        ("dibuat_oleh", "UUID", "FK pengguna(id), NOT NULL", "Admin pembuat jadwal"),
        ("created_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu dibuat"),
        ("updated_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu diperbarui"),
    ]),
    ("9. pendaftaran", "Wajib", "Pendaftaran siswa ke satu slot dan sumber perhitungan kuota.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas pendaftaran"),
        ("slot_id", "UUID", "FK slot_jadwal(id), NOT NULL", "Slot yang dipilih"),
        ("siswa_id", "UUID", "FK siswa(id), NOT NULL", "Siswa terdaftar"),
        ("jenis", "VARCHAR(20)", "NOT NULL DEFAULT 'reguler', CHECK", "reguler atau trial"),
        ("status", "VARCHAR(20)", "NOT NULL DEFAULT 'terdaftar', CHECK", "terdaftar, dibatalkan, hadir, tidak_hadir"),
        ("created_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu pendaftaran"),
        ("updated_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu diperbarui"),
        ("UNIQUE", "(slot_id, siswa_id)", "UNIQUE", "Mencegah siswa terdaftar dua kali"),
    ]),
    ("10. notifikasi", "Wajib", "Outbox konfirmasi dan pengingat. Satu tabel cukup untuk MVP; pengaturan template dapat berada di konfigurasi aplikasi.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas notifikasi"),
        ("slot_id", "UUID", "FK slot_jadwal(id), NOT NULL", "Sesi terkait"),
        ("pendaftaran_id", "UUID", "FK pendaftaran(id), NULL", "Diisi untuk pesan khusus siswa"),
        ("jenis", "VARCHAR(30)", "NOT NULL, CHECK", "konfirmasi, pengingat, perubahan, pembatalan"),
        ("penerima_tipe", "VARCHAR(20)", "NOT NULL, CHECK", "wali atau pengajar"),
        ("nomor_tujuan", "VARCHAR(20)", "NOT NULL", "Snapshot nomor saat pesan dibuat"),
        ("kanal", "VARCHAR(20)", "NOT NULL DEFAULT 'whatsapp', CHECK", "whatsapp, email, in_app"),
        ("isi_pesan", "TEXT", "NOT NULL", "Pesan final yang dikirim"),
        ("waktu_dijadwalkan", "TIMESTAMPTZ", "NOT NULL", "Waktu antrean"),
        ("waktu_dikirim", "TIMESTAMPTZ", "NULL", "Waktu berhasil dikirim"),
        ("status", "VARCHAR(20)", "NOT NULL DEFAULT 'terjadwal', CHECK", "terjadwal, diproses, terkirim, gagal"),
        ("id_pesan_eksternal", "VARCHAR(255)", "NULL", "ID dari WhatsApp provider"),
        ("pesan_error", "TEXT", "NULL", "Kesalahan terakhir"),
        ("jumlah_percobaan", "INTEGER", "NOT NULL DEFAULT 0, CHECK >= 0", "Jumlah percobaan kirim"),
        ("created_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu dibuat"),
        ("updated_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu diperbarui"),
    ]),
    ("11. ringkasan_jadwal_ai", "Tambahan / Main Quest AI", "Menyimpan hasil ringkasan AI hanya jika tim perlu audit/cache. Bukan bagian kritis alur penjadwalan.", [
        ("id", "UUID", "PK, DEFAULT gen_random_uuid()", "Identitas ringkasan"),
        ("pengajar_id", "UUID", "FK pengajar(id), NOT NULL", "Pemilik jadwal"),
        ("tanggal", "DATE", "NOT NULL", "Tanggal ringkasan"),
        ("isi_ringkasan", "TEXT", "NOT NULL", "Hasil ringkasan"),
        ("sumber", "VARCHAR(20)", "NOT NULL, CHECK", "template atau openai"),
        ("created_at", "TIMESTAMPTZ", "NOT NULL DEFAULT NOW()", "Waktu dibuat"),
        ("UNIQUE", "(pengajar_id, tanggal)", "UNIQUE", "Satu cache per pengajar per tanggal"),
    ]),
]


doc = Document()
section = doc.sections[0]
section.top_margin = Cm(1.8)
section.bottom_margin = Cm(1.8)
section.left_margin = Cm(1.8)
section.right_margin = Cm(1.8)

styles = doc.styles
styles["Normal"].font.name = "Inter"
styles["Normal"].font.size = Pt(10)
for style_name in ("Title", "Heading 1", "Heading 2", "Heading 3"):
    styles[style_name].font.name = "Inter"
    styles[style_name].font.color.rgb = RGBColor(36, 75, 90)

title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
run = title.add_run("RANCANGAN DATABASE – REVISI FINAL")
run.bold = True
run.font.name = "Inter"
run.font.size = Pt(20)
run.font.color.rgb = RGBColor(36, 75, 90)
subtitle = doc.add_paragraph()
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
subtitle.add_run("Sistem Penjadwalan Les Sunar Sanggita Music\nTim PESERU – A26-CS143").bold = True

add_heading(doc, "1. Tujuan dan Batasan", 1)
doc.add_paragraph(
    "Dokumen ini merupakan revisi rancangan awal berdasarkan use case yang telah divalidasi: mencegah "
    "kelebihan kuota dan bentrokan jadwal, mengirim konfirmasi/pengingat, serta menyediakan data jadwal "
    "yang dapat ditampilkan secara aksesibel. Struktur diprioritaskan untuk MVP empat minggu."
)
add_bullets(doc, [
    "Wajib MVP: akun internal, data master, slot jadwal, pendaftaran, kuota, dan notifikasi.",
    "Tambahan: penyimpanan ringkasan AI. Follow-up trial tidak dimasukkan karena dinyatakan sebagai fitur tambahan dan tidak mendukung alur utama.",
    "Pembayaran, payroll, absensi menyeluruh, dan data sensitif di luar kebutuhan tidak termasuk scope.",
    "MVP mengasumsikan kegiatan berlangsung di studio/rumah pengajar. Dukungan kunjungan (visit) dapat ditambahkan setelah kebutuhan dikonfirmasi UMKM.",
])

add_heading(doc, "2. Keputusan Desain", 1)
add_numbered(doc, [
    "Gunakan UUID sebagai primary key agar aman untuk integrasi dan deployment terdistribusi.",
    "Gunakan TIMESTAMPTZ untuk waktu sesi dan notifikasi. Aplikasi menampilkan waktu dalam zona Asia/Jakarta.",
    "Gabungkan tanggal dan jam menjadi waktu_mulai/waktu_selesai; ini mengurangi kesalahan validasi bentrokan lintas tanggal.",
    "Pisahkan wali dari siswa karena satu wali dapat memiliki lebih dari satu siswa.",
    "Gunakan tabel penghubung pengajar_instrumen karena satu pengajar dapat mengajar beberapa instrumen.",
    "Simpan nomor_tujuan dan isi_pesan sebagai snapshot di notifikasi agar riwayat pengiriman tetap konsisten ketika data kontak/template berubah.",
    "Perhitungan dan pemesanan kuota wajib dilakukan dalam transaksi database untuk mencegah dua request bersamaan mengisi kursi terakhir.",
])

add_heading(doc, "3. Ringkasan Entitas", 1)
summary_rows = [(name.split(". ", 1)[1], scope, purpose) for name, scope, purpose, _ in TABLES]
add_table(doc, ["Tabel", "Prioritas", "Fungsi"], summary_rows, [4.2, 3.2, 10.5])

add_heading(doc, "4. Detail Tabel", 1)
for name, scope, purpose, rows in TABLES:
    add_heading(doc, name, 2)
    p = doc.add_paragraph()
    p.add_run(f"Prioritas: {scope}. ").bold = True
    p.add_run(purpose)
    add_table(doc, ["Kolom", "Tipe Data", "Constraint", "Keterangan"], rows, [4, 3.2, 6, 5])

add_heading(doc, "5. Relasi Utama", 1)
add_bullets(doc, [
    "pengguna 1 — 0..1 pengajar",
    "pengajar M — N instrumen melalui pengajar_instrumen",
    "wali 1 — N siswa",
    "pengajar, instrumen, studio, dan pengguna(admin) masing-masing 1 — N slot_jadwal",
    "slot_jadwal 1 — N pendaftaran; siswa 1 — N pendaftaran",
    "slot_jadwal 1 — N notifikasi; pendaftaran 1 — N notifikasi (opsional)",
    "pengajar 1 — N ringkasan_jadwal_ai",
])

add_heading(doc, "6. Aturan Bisnis Wajib", 1)
add_numbered(doc, [
    "kapasitas slot harus lebih dari nol dan tidak boleh melebihi kapasitas_maks studio.",
    "waktu_selesai harus lebih besar daripada waktu_mulai.",
    "pengajar harus aktif dan instrumen harus terdaftar pada pengajar tersebut.",
    "Slot aktif milik pengajar yang sama tidak boleh memiliki rentang waktu yang bertabrakan.",
    "Studio yang sama tidak boleh dipakai oleh dua slot aktif pada waktu yang bertabrakan.",
    "Siswa yang sama tidak boleh didaftarkan dua kali pada slot yang sama.",
    "Pendaftaran hanya diterima ketika status slot dibuka dan jumlah pendaftaran aktif masih di bawah kapasitas.",
    "Status pendaftaran dibatalkan tidak dihitung sebagai pemakaian kuota.",
    "Jadwal yang sudah mempunyai pendaftaran tidak dihapus; ubah status menjadi dibatalkan untuk menjaga histori.",
    "Password, token API, dan kredensial tidak boleh disimpan sebagai teks biasa atau dimasukkan ke repository.",
])

add_heading(doc, "7. Index dan Integritas yang Disarankan", 1)
add_bullets(doc, [
    "INDEX slot_jadwal(pengajar_id, waktu_mulai, waktu_selesai)",
    "INDEX slot_jadwal(studio_id, waktu_mulai, waktu_selesai)",
    "UNIQUE pendaftaran(slot_id, siswa_id)",
    "INDEX pendaftaran(slot_id, status)",
    "INDEX notifikasi(status, waktu_dijadwalkan)",
    "UNIQUE ringkasan_jadwal_ai(pengajar_id, tanggal)",
    "Gunakan transaksi SERIALIZABLE atau row locking pada proses pendaftaran dan hitung kuota di backend.",
])

add_heading(doc, "8. Tabel yang Dihapus/Diubah dari Rancangan Awal", 1)
add_table(doc, ["Bagian Awal", "Keputusan Revisi", "Alasan"], [
    ("pengatur_pengingat", "Tidak wajib sebagai tabel MVP", "Template dan menit pengingat cukup dari environment/config sampai admin memang perlu mengubahnya lewat UI."),
    ("followup_trial", "Dikeluarkan dari schema utama", "Fitur tambahan; dikerjakan hanya setelah fitur wajib selesai."),
    ("tanggal + jam terpisah", "Diganti waktu_mulai + waktu_selesai TIMESTAMPTZ", "Validasi bentrokan dan zona waktu lebih aman."),
    ("jenis_lokasi studio/visit", "MVP hanya studio", "Use case tervalidasi berfokus pada rumah/studio pengajar; visit belum menjadi kebutuhan utama."),
    ("relasi notifikasi ke wali/pengajar", "Gunakan penerima_tipe + nomor_tujuan snapshot", "Struktur lebih sederhana dan histori tidak berubah saat nomor master diperbarui."),
    ("ringkasan_jadwal", "Tetap sebagai tabel tambahan", "Berguna untuk cache/audit fitur Generative AI, tetapi bukan sumber kebenaran jadwal."),
], [4, 6, 8.5])

add_heading(doc, "9. Catatan Implementasi", 1)
doc.add_paragraph(
    "Constraint sederhana diterapkan di database. Aturan yang memerlukan pemeriksaan lintas tabel—kapasitas studio, "
    "keahlian instrumen, bentrokan rentang waktu, dan kuota—diterapkan pada service backend di dalam transaksi. "
    "Pengujian minimum harus membuktikan enam murid diterima pada kapasitas enam dan murid ketujuh ditolak, "
    "serta jadwal pengajar/studio yang bertabrakan ditolak."
)

doc.save(OUTPUT)
print(OUTPUT)
