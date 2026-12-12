"""Cek kebocoran data pribadi sebelum commit.

Mengambil nama siswa dan nomor HP dari Excel mentah, lalu mencarinya di semua file teks
folder data-science (kecuali .venv), termasuk output notebook.
Keluar dengan kode 1 bila ada temuan.

Pemakaian (dari folder data-science):
    python scripts/check_pii.py [path_excel]   # tanpa argumen: SSG_SOURCE di .env
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import pandas as pd  # noqa: E402
import ssg_data as d  # noqa: E402

SKIP_DIRS = {".venv", "__pycache__", ".ipynb_checkpoints"}
TEXT_SUFFIXES = {".py", ".ipynb", ".csv", ".md", ".txt", ".json", ".r", ".rmd", ".qmd", ".html"}
MIN_NAME_LEN = 4  # nama yang sangat pendek terlalu sering cocok dengan kata biasa
# Kata umum yang juga muncul sebagai nama/sapaan; bukan identitas.
ALLOW = {"bapak", "papa", "mama", "kakak", "adik", "dede", "agung", "nada", "gung", "dayu", "made",
         "komang", "kadek", "putu", "gede", "ketut", "nyoman", "ayu", "bagus", "bulan", "bintang",
         "rindik", "gitar", "drum", "biola", "piano", "vokal", "keyboard", "trial", "lanjut", "visit",
         "anak", "demi", "tiga", "adiknya"}  # "anak" (Anak Agung), "demi", "tiga", "adiknya": kata umum


def private_terms(xlsx) -> tuple[set[str], set[str]]:
    xl = pd.ExcelFile(xlsx)
    names, phones = set(), set()
    raw = d.read_day_sheets(xl)
    raw = raw[~raw["baris_penanda"]]
    frames = [raw[["nama", "hp"]].rename(columns={"hp": "kontak"})]
    for sheet, name_col, phone_col in [("Database Siswa", "Nama", "Kontak"), ("Siswa Aktif", "Nama Siswa", "No. HP"),
                                       ("Follow Up Trial", "Nama Siswa", "No. HP")]:
        df = pd.read_excel(xl, sheet_name=sheet, dtype=object)
        frames.append(df[[name_col, phone_col]].set_axis(["nama", "kontak"], axis=1))
    for df in frames:
        for name, phone in df.itertuples(index=False):
            for full in d.participant_names(name):
                for token in [full, *full.split()]:
                    if len(token) >= MIN_NAME_LEN and token not in ALLOW:
                        names.add(token)
            p = d.normalize_phone(phone)
            if p:
                phones.update({p, "0" + p[2:], p[2:]})
    # Nama pengajar (staf) boleh muncul di data bersih; jangan dianggap nama siswa.
    teachers = {t.lower() for t in d.build_teachers(xl, d.build_schedule(raw, "x")[0])["pengajar"]}
    teachers |= {t.lower() for t in d.build_students(xl, "x")["pengajar_utama"]}
    names -= {tok for t in teachers for tok in [t, *t.split()]}
    return names, phones


def name_regex(names: set[str]) -> re.Pattern:
    """Pola yang cocok dengan salah satu nama (utuh per kata, tanpa peduli huruf besar-kecil)."""
    return re.compile(r"\b(" + "|".join(map(re.escape, sorted(names, key=len, reverse=True))) + r")\b", re.IGNORECASE)


def main() -> int:
    xlsx = d.get_source(sys.argv[1] if len(sys.argv) > 1 else None)
    names, phones = private_terms(xlsx)
    name_re = name_regex(names)
    findings = 0
    for path in ROOT.rglob("*"):
        if path.suffix.lower() not in TEXT_SUFFIXES or SKIP_DIRS & set(path.relative_to(ROOT).parts):
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        digits_only = re.sub(r"[\s\-‑.]", "", text)
        hits = sorted({m.group(0).lower() for m in name_re.finditer(text)})
        phone_hits = sorted(p for p in phones if p in digits_only)
        if hits or phone_hits:
            findings += 1
            print(f"{path.relative_to(ROOT)}: nama={hits[:10]} nomor={len(phone_hits)}")
    print(f"{len(names)} nama dan {len(phones) // 3} nomor diperiksa; file bermasalah: {findings}")
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main())
