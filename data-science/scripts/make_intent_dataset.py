"""Dataset intent pesan orang tua untuk tim Gen AI (use case 3 Project Plan).

Menghasilkan dua file di data/intent/:
- intent_dataset.csv: pesan SINTETIS dari template, berlabel 4 intent + `lainnya`,
  dengan kolom `split` (train/test) yang dibagi per template agar tidak bocor.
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
TEST_TEMPLATES = 2        # template per intent yang seluruhnya masuk data uji

# Nama generik (bukan nama siswa SSG) untuk mengisi slot {anak}.
NAMES = ["Kadek", "Komang", "Putu", "Made", "Nyoman", "Ketut", "Gede", "Ayu", "Rizky", "Aulia",
         "Bima", "Citra", "Sekar", "Fajar", "Tari", "Hana", "Indra", "Jaya", "Laras", "Nanda"]
INSTRUMENTS = ["piano", "keyboard", "gitar", "drum", "biola", "vokal", "rindik"]
DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
HOURS = ["09.00", "10.00", "13.00", "14.00", "15.00", "16.00", "17.00", "18.00", "19.00"]
GREETINGS = ["Kak", "Bu", "Pak", "Min", "Halo kak", "Selamat sore kak", "Pagi kak"]
REASONS = ["sakit", "ada acara keluarga", "ada ujian sekolah", "pulang kampung", "ada upacara adat",
           "ibunya baru melahirkan", "les tambahan di sekolah"]

TEMPLATES = {
    "daftar": [
        "{sapa}, saya mau daftarkan anak saya {anak} les {instrumen}, masih ada jadwal kosong?",
        "{sapa}, {anak} mau lanjut les {instrumen} setelah trial kemarin, daftarnya bagaimana?",
        "Permisi {sapa}, kalau mau ikut kelas {instrumen} untuk anak umur 8 tahun bisa?",
        "{sapa}, adiknya {anak} juga mau ikut les {instrumen}, bisa didaftarkan sekalian?",
        "{sapa} mau tanya pendaftaran les {instrumen} hari {hari}, caranya gimana ya",
        "Halo, saya tertarik les {instrumen} untuk saya sendiri, bisa daftar untuk dewasa?",
        "{sapa}, {anak} sudah cocok sama gurunya, kami mau lanjut reguler {instrumen}",
        "{sapa}, mau booking trial {instrumen} untuk {anak} minggu ini bisa?",
        "{sapa}, saya mau daftar paket les {instrumen} mulai bulan depan",
        "{sapa}, masih terima murid baru untuk {instrumen}? anak saya {anak} pengen ikut",
    ],
    "jadwal_ulang": [
        "{sapa}, les {anak} hari {hari} bisa dipindah ke jam {jam}?",
        "{sapa}, minggu ini {anak} bisa reschedule ke hari {hari}? soalnya {alasan}",
        "{sapa}, jadwal {instrumen} {anak} tolong dimajukan ke jam {jam} ya",
        "{sapa}, bisa tukar jadwal les {anak} dari {hari} ke hari lain?",
        "{sapa}, mulai bulan depan {anak} mau ganti jadwal jadi {hari} jam {jam}",
        "{sapa}, les {anak} jam {jam} bisa dimundurkan sedikit? masih di jalan",
        "{sapa}, kalau les {anak} dipindah ke sore bisa? pagi {alasan}",
        "{sapa} jadwal les {instrumen} hari {hari} mau saya geser ke minggu depan bisa?",
        "{sapa}, minta tolong jadwal pengganti untuk les {anak} yang kemarin",
        "{sapa}, {anak} bisanya hari {hari} jam {jam}, tolong diatur ulang ya",
    ],
    "izin_batal": [
        "{sapa}, hari ini {anak} izin tidak les dulu, {alasan}",
        "{sapa}, {anak} izin les {instrumen} hari {hari} karena {alasan}",
        "{sapa}, mohon maaf {anak} cuti dulu 2 minggu ya, {alasan}",
        "{sapa}, les {anak} besok dibatalkan dulu ya, {alasan}",
        "{sapa}, kami mau berhenti les dulu untuk sementara",
        "{sapa}, {anak} off dulu bulan ini, nanti kami kabari lagi",
        "{sapa}, maaf mendadak, {anak} tidak bisa datang les jam {jam}",
        "{sapa}, minggu ini {anak} libur les dulu ya, {alasan}",
        "{sapa}, sampaikan ke gurunya {anak} absen hari {hari}",
        "{sapa}, {anak} berhenti les {instrumen} mulai bulan depan",
    ],
    "tanya_jadwal": [
        "{sapa}, les {anak} minggu ini jam berapa ya?",
        "{sapa}, besok {anak} jadi les {instrumen} kan?",
        "{sapa}, jadwal les {anak} hari {hari} masih sama?",
        "{sapa}, mau konfirmasi les {anak} hari {hari} jam {jam} ya",
        "{sapa}, gurunya {anak} hari ini masuk?",
        "{sapa}, les {instrumen} {anak} di studio mana ya?",
        "{sapa}, sisa jadwal les {anak} bulan ini kapan saja?",
        "{sapa}, hari {hari} studio buka sampai jam berapa?",
        "{sapa}, jadwal pengganti {anak} jadinya kapan ya?",
        "{sapa}, minggu depan ada les {instrumen} tidak?",
    ],
    "lainnya": [
        "{sapa}, terima kasih ya untuk lesnya hari ini",
        "{sapa}, pembayaran bisa transfer ke rekening mana?",
        "{sapa}, gitar {anak} senarnya putus, bisa beli di studio?",
        "{sapa}, rekomendasi lagu buat latihan di rumah apa ya?",
        "{sapa}, apakah ada lomba musik bulan ini?",
        "Selamat hari raya {sapa}, semoga sehat selalu",
    ],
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
        text = text.replace("tidak", "gak").replace("bisa", "bs").replace("yang", "yg")
    return text


def synthetic() -> pd.DataFrame:
    rng = random.Random(SEED)
    rows = []
    for intent, templates in TEMPLATES.items():
        test_ids = set(rng.sample(range(len(templates)), TEST_TEMPLATES))
        for t_idx, template in enumerate(templates):
            for _ in range(PER_TEMPLATE):
                text = template.format(
                    sapa=rng.choice(GREETINGS), anak=rng.choice(NAMES), instrumen=rng.choice(INSTRUMENTS),
                    hari=rng.choice(DAYS), jam=rng.choice(HOURS), alasan=rng.choice(REASONS))
                rows.append({"teks": light_noise(text, rng), "intent": intent,
                             "template_id": f"{intent}-{t_idx:02d}", "sumber": "sintetis",
                             "split": "test" if t_idx in test_ids else "train"})
    df = pd.DataFrame(rows).drop_duplicates("teks").reset_index(drop=True)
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
    df = pd.DataFrame(rows).drop_duplicates("teks").reset_index(drop=True)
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
