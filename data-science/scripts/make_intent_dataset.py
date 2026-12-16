"""Dataset intent pesan orang tua untuk tim Gen AI (use case 3 Project Plan).

Menghasilkan dua file di data/intent/:
- intent_dataset.csv: pesan SINTETIS dari template, berlabel 4 intent + `lainnya`,
  dengan kolom `split` (train/test) yang dibagi per template agar tidak bocor. Template dikelompokkan
  per `subtopik`, dan satu template tiap subtopik masuk test, sehingga tiap subtopik ada di train dan test.
- catatan_admin_berlabel.csv: catatan admin ASLI dari kolom Catatan di Excel, dengan label
  berbasis kata kunci. Kolom `perlu_review` = True: label wajib dicek manual sebelum dipakai.
  Catatan yang memuat alamat atau angka panjang dibuang demi privasi.

Pemakaian (dari folder data-science):
    python scripts/make_intent_dataset.py [path_excel]
"""
import random
import re
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import ssg_data as d  # noqa: E402
from check_pii import name_regex, private_terms  # noqa: E402  (folder scripts ada di sys.path)

SEED = 42
PER_TEMPLATE = 8          # variasi per template

# Nama generik (bukan nama siswa SSG) untuk mengisi slot {anak}.
NAMES = ["Kadek", "Komang", "Putu", "Made", "Nyoman", "Ketut", "Gede", "Ayu", "Rizky", "Aulia",
         "Bima", "Citra", "Sekar", "Fajar", "Tari", "Hana", "Indra", "Jaya", "Laras", "Nanda"]
INSTRUMENTS = ["piano", "keyboard", "gitar", "drum", "biola", "vokal", "rindik"]
DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
HOURS = ["09.00", "10.00", "13.00", "14.00", "15.00", "16.00", "17.00", "18.00", "19.00"]
GREETINGS = ["Kak", "Bu", "Pak", "Min", "Halo kak", "Selamat sore kak", "Pagi kak"]
REASONS = ["sakit", "ada acara keluarga", "ada ujian sekolah", "pulang kampung", "ada upacara adat",
           "ibunya baru melahirkan", "les tambahan di sekolah"]

# Template per intent, dikelompokkan per subtopik (minimal 3 template). Satu template tiap subtopik masuk data
# uji, jadi setiap konsep ada di train dan test tanpa kebocoran pola kalimat.
# `lainnya` selalu dalam konteks les musik: kosakata perbankan/belanja umum (transfer, rekening, saldo, paket)
# sengaja dihindari agar tidak menabrak sampel out-of-domain ai-service.
TEMPLATES = {
    "daftar": {
        "daftar_baru": [
            "{sapa}, saya mau daftarkan anak saya {anak} les {instrumen}, masih ada jadwal kosong?",
            "{sapa}, masih terima murid baru untuk {instrumen}? anak saya {anak} pengen ikut",
            "{sapa}, {anak} pengen belajar {instrumen} dari nol, bisa langsung daftar?",
        ],
        "lanjut_setelah_trial": [
            "{sapa}, {anak} mau lanjut les {instrumen} setelah trial kemarin, daftarnya bagaimana?",
            "{sapa}, {anak} sudah cocok sama gurunya, kami mau lanjut reguler {instrumen}",
            "{sapa}, habis trial kemarin {anak} ketagihan, mau lanjut les {instrumen} rutin",
        ],
        "booking_trial": [
            "{sapa}, mau booking trial {instrumen} untuk {anak} minggu ini bisa?",
            "{sapa}, mau coba kelas trial {instrumen} dulu sebelum daftar bisa?",
            "{sapa}, {anak} boleh ikut kelas percobaan {instrumen} dulu?",
        ],
        "saudara_teman": [
            "{sapa}, adiknya {anak} juga mau ikut les {instrumen}, bisa didaftarkan sekalian?",
            "{sapa}, temen {anak} juga mau gabung les {instrumen}, daftarnya ke siapa?",
            "{sapa}, kakaknya {anak} mau ikut les {instrumen} juga, bisa daftar?",
        ],
        "syarat_slot": [
            "Permisi {sapa}, kalau mau ikut kelas {instrumen} untuk anak umur 8 tahun bisa?",
            "{sapa}, kalau mau ambil kelas {instrumen} hari {hari} masih ada slot?",
            "{sapa} mau tanya pendaftaran les {instrumen} hari {hari}, caranya gimana ya",
        ],
        "dewasa_visit_paket": [
            "Halo, saya tertarik les {instrumen} untuk saya sendiri, bisa daftar untuk dewasa?",
            "{sapa}, saya mau daftar les {instrumen} home visit untuk {anak}",
            "{sapa}, saya mau daftar paket les {instrumen} mulai bulan depan",
            "{sapa}, formulir pendaftaran murid baru di mana ya?",
        ],
    },
    "jadwal_ulang": {
        "pindah_jam": [
            "{sapa}, les {anak} hari {hari} bisa dipindah ke jam {jam}?",
            "{sapa}, jadwal {instrumen} {anak} tolong dimajukan ke jam {jam} ya",
            "{sapa}, jm les {anak} tolong ditukar ke jam {jam} ya, {alasan}",
            "{sapa}, boleh minta les {instrumen} {anak} digeser 30 menit lebih awal?",
        ],
        "pindah_hari": [
            "{sapa}, minggu ini {anak} bisa reschedule ke hari {hari}? soalnya {alasan}",
            "{sapa}, bisa tukar jadwal les {anak} dari {hari} ke hari lain?",
            "{sapa}, les {anak} bsk bisa diganti ke hari {hari} gak?",
        ],
        "telat_mundur": [
            "{sapa}, les {anak} jam {jam} bisa dimundurkan sedikit? masih di jalan",
            "{sapa}, kalau les {anak} dipindah ke sore bisa? pagi {alasan}",
            "{sapa}, {anak} telat 15 menit, lesnya bisa diundur?",
        ],
        "ganti_permanen": [
            "{sapa}, mulai bulan depan {anak} mau ganti jadwal jadi {hari} jam {jam}",
            "{sapa}, {anak} minta pindah jadwal ke {hari} sore",
            "{sapa}, {anak} bisanya hari {hari} jam {jam}, tolong diatur ulang ya",
        ],
        "jadwal_pengganti": [
            "{sapa}, minta tolong jadwal pengganti untuk les {anak} yang kemarin",
            "{sapa} jadwal les {instrumen} hari {hari} mau saya geser ke minggu depan bisa?",
            "{sapa}, hari {hari} {anak} {alasan}, bisa dijadwalkan ulang?",
            "{sapa}, slot jam {jam} hari {hari} kosong? mau pindahin les {anak} ke situ",
        ],
    },
    "izin_batal": {
        "izin_hari_ini": [
            "{sapa}, hari ini {anak} izin tidak les dulu, {alasan}",
            "{sapa}, {anak} gak masuk les hari ini ya, {alasan}",
            "{sapa}, maaf mendadak, {anak} tidak bisa datang les jam {jam}",
        ],
        "izin_tanggal": [
            "{sapa}, {anak} izin les {instrumen} hari {hari} karena {alasan}",
            "{sapa}, {anak} berhalangan hadir hari {hari}",
            "{sapa}, sampaikan ke gurunya {anak} absen hari {hari}",
            "{sapa}, tolong kabari gurunya, {anak} tidak ikut les besok",
        ],
        "batal_sesi": [
            "{sapa}, les {anak} besok dibatalkan dulu ya, {alasan}",
            "{sapa}, batal dulu les {anak} jam {jam}, {alasan}",
            "{sapa}, minggu ini {anak} libur les dulu ya, {alasan}",
            "{sapa}, izin ya {anak} bolos les {instrumen} minggu ini",
        ],
        "cuti": [
            "{sapa}, mohon maaf {anak} cuti dulu 2 minggu ya, {alasan}",
            "{sapa}, {anak} off dulu bulan ini, nanti kami kabari lagi",
            "{sapa}, sementara {anak} stop les dulu ya sampai ujian selesai",
        ],
        "berhenti": [
            "{sapa}, kami mau berhenti les dulu untuk sementara",
            "{sapa}, {anak} berhenti les {instrumen} mulai bulan depan",
            "{sapa}, {anak} tidak lanjut les {instrumen} lagi ya",
        ],
    },
    "tanya_jadwal": {
        "jam_les": [
            "{sapa}, les {anak} minggu ini jam berapa ya?",
            "{sapa}, les {anak} hari ini jm brp ya?",
            "{sapa}, bsk {anak} les jam {jam} atau jam berapa?",
        ],
        "konfirmasi": [
            "{sapa}, besok {anak} jadi les {instrumen} kan?",
            "{sapa}, jadwal les {anak} hari {hari} masih sama?",
            "{sapa}, mau konfirmasi les {anak} hari {hari} jam {jam} ya",
        ],
        "guru": [
            "{sapa}, gurunya {anak} hari ini masuk?",
            "{sapa}, gurunya {anak} untuk les {instrumen} siapa ya?",
            "{sapa}, hari {hari} yang ngajar {anak} guru yang biasa kan?",
        ],
        "lokasi": [
            "{sapa}, les {instrumen} {anak} di studio mana ya?",
            "{sapa}, les {anak} hari {hari} di studio Soka atau Subita?",
            "{sapa}, {anak} les di ruang mana ya hari ini?",
        ],
        "jadwal_mendatang": [
            "{sapa}, sisa jadwal les {anak} bulan ini kapan saja?",
            "{sapa}, cek jadwal {anak} bulan depan dong",
            "{sapa}, minggu ini {anak} kebagian les hari apa?",
            "{sapa}, jadwal pengganti {anak} jadinya kapan ya?",
        ],
        "operasional": [
            "{sapa}, hari {hari} studio buka sampai jam berapa?",
            "{sapa}, minggu depan ada les {instrumen} tidak?",
            "{sapa}, hari libur nasional tetap ada les?",
        ],
    },
    "lainnya": {
        "terima_kasih": [
            "{sapa}, terima kasih ya untuk lesnya hari ini",
            "{sapa}, makasih banyak gurunya sabar sekali ngajar {anak}",
            "{sapa}, {anak} senang sekali les di sini, terima kasih ya",
        ],
        "biaya_les": [
            "{sapa}, SPP les {instrumen} bulan ini berapa ya?",
            "{sapa}, SPP les {anak} sudah saya lunasi, mohon dicek ya",
            "{sapa}, boleh minta kuitansi SPP les {anak}?",
        ],
        "alat_fasilitas": [
            "{sapa}, gitar {anak} senarnya putus, bisa beli di studio?",
            "{sapa}, di studio ada {instrumen} untuk latihan atau harus bawa sendiri?",
            "{sapa}, parkir motor untuk antar les di studio di mana ya?",
        ],
        "materi_latihan": [
            "{sapa}, rekomendasi lagu buat latihan di rumah apa ya?",
            "{sapa}, buku materi {instrumen} untuk {anak} beli di mana?",
            "{sapa}, gimana perkembangan {anak} belajar {instrumen}?",
        ],
        "acara_musik": [
            "{sapa}, apakah ada lomba musik bulan ini?",
            "{sapa}, konser murid akhir tahun diadakan di mana?",
            "{sapa}, {anak} boleh ikut recital {instrumen} bulan depan?",
        ],
        "ucapan": [
            "Selamat hari raya {sapa}, semoga sehat selalu",
            "Rahajeng galungan {sapa}, semoga rahayu untuk guru-guru di studio",
            "{sapa}, selamat tahun baru untuk semua guru les",
        ],
    },
}

RULES = [  # urutan penting: label pertama yang cocok dipakai
    ("izin_batal", r"izin|cuti|\boff\b|batal|libur|berhalangan|lahiran|sakit|berhenti"),
    ("jadwal_ulang", r"pindah|reschedule|majukan|mundur|ganti jam|tawarkan jam|berubah|geser"),
    ("daftar", r"lanjut|\bmulai\b|daftar"),
    ("tanya_jadwal", r"konfirmasi|folup|follow|tanya|update jadwal"),
]
PRIVATE = re.compile(r"\b(jl|jalan|gg|gang|no|perum|blok|residence)\b\.?|\d{5,}", re.IGNORECASE)


def light_noise(text: str, rng: random.Random) -> str:
    """Variasi gaya chat: huruf kecil, tanpa tanda baca, singkatan."""
    if rng.random() < 0.3:
        text = text.lower()
    if rng.random() < 0.3:
        text = re.sub(r"[?,.]", "", text)
    if rng.random() < 0.2:
        text = (text.replace("tidak", "gak").replace("bisa", "bs").replace("yang", "yg")
                .replace("besok", "bsk").replace("sudah", "udh").replace("gimana", "gmn"))
    return text


def drop_duplicate_texts(df: pd.DataFrame) -> pd.DataFrame:
    """Buang teks kembar, tanpa membedakan huruf besar-kecil dan spasi di tepi ("off" = "Off")."""
    return df[~df["teks"].str.lower().str.strip().duplicated()].reset_index(drop=True)


def synthetic() -> pd.DataFrame:
    rng = random.Random(SEED)
    rows = []
    for intent, groups in TEMPLATES.items():
        items = [(group, t) for group, templates in groups.items() for t in templates]
        # satu template uji per subtopik: tiap subtopik ada di train dan test
        test_ids = {items.index((group, rng.choice(templates))) for group, templates in groups.items()}
        for t_idx, (group, template) in enumerate(items):
            for _ in range(PER_TEMPLATE):
                text = template.format(
                    sapa=rng.choice(GREETINGS), anak=rng.choice(NAMES), instrumen=rng.choice(INSTRUMENTS),
                    hari=rng.choice(DAYS), jam=rng.choice(HOURS), alasan=rng.choice(REASONS))
                rows.append({"teks": light_noise(text, rng), "intent": intent, "subtopik": group,
                             "template_id": f"{intent}-{t_idx:02d}", "sumber": "sintetis",
                             "split": "test" if t_idx in test_ids else "train"})
    df = drop_duplicate_texts(pd.DataFrame(rows))
    df.insert(0, "id", [f"SYN-{i:04d}" for i in range(len(df))])
    return df


def admin_notes(xlsx) -> pd.DataFrame:
    # Daftar nama siswa yang sama dengan pemindai PII: catatan yang menyebut nama siswa dibuang.
    student_name = name_regex(private_terms(xlsx)[0])
    rows = []
    for _, row in d.read_day_sheets(xlsx).iterrows():
        note = d.clean_text(row["catatan"])
        # Catatan di baris home visit biasanya berisi alamat siswa: selalu dibuang.
        is_visit = d.parse_location(row["lokasi"])[0] == "VISIT"
        if not note or is_visit or PRIVATE.search(note) or student_name.search(note):
            continue
        label = next((name for name, pattern in RULES if re.search(pattern, note, re.IGNORECASE)), "lainnya")
        rows.append({"teks": note, "intent": label, "sumber": "catatan_admin",
                     "label_oleh": "aturan_kata_kunci", "perlu_review": True})
    df = drop_duplicate_texts(pd.DataFrame(rows))
    df.insert(0, "id", [f"ADM-{i:03d}" for i in range(len(df))])
    return df


def main() -> None:
    xlsx = d.get_source(sys.argv[1] if len(sys.argv) > 1 else None)
    out = ROOT / "data/intent"
    out.mkdir(parents=True, exist_ok=True)
    syn = synthetic()
    syn.to_csv(out / "intent_dataset.csv", index=False)
    notes = admin_notes(xlsx)
    notes.to_csv(out / "catatan_admin_berlabel.csv", index=False)
    # Pemeriksaan kebocoran: tidak ada template yang muncul di train dan test sekaligus.
    leak = syn.groupby("template_id")["split"].nunique().gt(1).sum()
    assert leak == 0, f"{leak} template bocor ke train dan test"
    print(syn.groupby(["intent", "split"]).size().unstack(fill_value=0))
    print(f"catatan admin: {len(notes)} baris", notes["intent"].value_counts().to_dict())


if __name__ == "__main__":
    main()
