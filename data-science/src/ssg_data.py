"""Wrangling dan analisis data jadwal Sunar Sanggita.

Satu sumber logika untuk notebook, skrip, dan dasbor:
- `build_all(xlsx, salt)` membaca Excel mentah dan menghasilkan tabel bersih yang sudah dianonimkan.
- Fungsi analisis (`occupancy`, `teacher_load`, ...) dipakai notebook 02 dan dasbor.

Data pribadi (nama siswa, nomor HP, alamat, catatan bebas) tidak pernah keluar dari modul ini:
nama dan nomor diganti ID hasil hash ber-salt, catatan bebas diganti penanda boolean.
"""

from __future__ import annotations

import hashlib
import os
import re
from pathlib import Path

import pandas as pd

DAY_SHEETS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
DAY_ORDER = {d: i for i, d in enumerate(DAY_SHEETS)}
BRANCHES = ["Soka", "Subita", "Kerobokan", "Tabanan", "Jakarta", "Surabaya"]
DEFAULT_DURATION_MIN = 60  # dipakai bila sel waktu hanya berisi jam mulai
MAX_EMPTY_GAP = 8  # jeda baris kosong yang menandai akhir tabel jadwal di sheet per hari

TEACHER_ALIASES = {"yopie": "Yopi", "pak anto": "Anto", "kak dede": "Dede"}
INSTRUMENT_ALIASES = {
    "piano": "Piano", "keyboard": "Keyboard", "piano/keyboard": "Keyboard",
    "gitar": "Gitar", "drum": "Drum", "biola": "Biola", "vokal": "Vokal", "rindik": "Rindik",
}
TRIAL_RESULT = {
    "lanjut": "LANJUT", "tidak lanjut": "TIDAK_LANJUT",
    "belum konfirmasi": "BELUM_KONFIRMASI", "trial": "MASIH_TRIAL",
}
# Rekap jam guru historis dari SOP BAB 10.3 (periode tidak disebutkan; hanya pembanding audit).
SOP_TEACHER_HOURS = {
    "Andi": 24, "Dede": 14, "Wiguna": 42, "Yopi": 3, "Rai": 40, "Aris": 12,
    "Agung": 31, "Nada": 12, "Rudi": 30, "Wawan": 2,
}

_TIME_RE = re.compile(r"(\d{1,2})[.:](\d{2})")
_INVISIBLE_RE = re.compile(r"[​-‏‪-‮⁠﻿]")


# ---------------------------------------------------------------- salt & ID

ENV_FILE = Path(__file__).resolve().parents[1] / ".env"


def _env_value(key: str, env_file: str | Path | None = None) -> str | None:
    """Nilai dari environment variable, atau dari baris KEY=... di data-science/.env."""
    value = os.environ.get(key)
    path = Path(env_file) if env_file else ENV_FILE
    if not value and path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.startswith(key + "="):
                value = line.split("=", 1)[1].strip()
    return value or None


def get_salt(env_file: str | Path | None = None) -> str:
    """Salt dari env DS_SALT, atau dari file .env di folder data-science."""
    salt = _env_value("DS_SALT", env_file)
    if not salt:
        raise RuntimeError(
            "DS_SALT belum diset. Buat file data-science/.env berisi DS_SALT=<teks acak>, "
            "atau set environment variable DS_SALT. Simpan salt yang sama agar ID konsisten antar-run."
        )
    return salt


def get_source(ref: str | Path | None = None) -> Path:
    """Path file Excel mentah (.xlsx): argumen, atau SSG_SOURCE di env / data-science/.env.

    File berisi data pribadi siswa: simpan di luar repo.
    """
    ref = ref or _env_value("SSG_SOURCE")
    if not ref:
        raise RuntimeError("Sumber data belum diset. Tambahkan SSG_SOURCE=<path file .xlsx> di data-science/.env, "
                           "atau berikan path sebagai argumen.")
    path = Path(ref)
    if not path.is_file():
        raise FileNotFoundError(f"File Excel tidak ditemukan: {path}")
    return path


def _hash_id(prefix: str, salt: str, *parts: str) -> str:
    digest = hashlib.sha256("|".join((salt, *parts)).encode("utf-8")).hexdigest()
    return f"{prefix}{digest[:10]}"


# ---------------------------------------------------------------- normalisasi

def clean_text(value) -> str:
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return ""
    text = _INVISIBLE_RE.sub("", str(value)).replace("\xa0", " ")
    return re.sub(r"\s+", " ", text).strip()


def normalize_phone(value) -> str:
    """Nomor HP ke format 62xxxxxxxxx. Kosong bila tidak terbaca. Bila ada dua nomor, ambil yang pertama."""
    text = clean_text(value)
    if not text:
        return ""
    first = re.split(r"[/,;]| atau ", text)[0]
    if re.fullmatch(r"\d+\.0", first.strip()):  # angka yang tersimpan sebagai float, mis. 8111222333.0
        first = first.strip()[:-2]
    digits = re.sub(r"\D", "", first)
    if digits.startswith("62"):
        pass
    elif digits.startswith("0"):
        digits = "62" + digits[1:]
    elif digits.startswith("8"):
        digits = "62" + digits
    else:
        return ""
    return digits if 10 <= len(digits) <= 15 else ""


def normalize_teacher(value) -> str:
    text = clean_text(value)
    if not text:
        return "Tidak diketahui"
    return TEACHER_ALIASES.get(text.lower(), text.title())


def _split_list(value) -> list[str]:
    """"Drum & Gitar", "Rai dan Dede", "Piano, Keyboard" ke daftar item."""
    return [x for x in (clean_text(p) for p in re.split(r"&|,|/|\s+dan\s+", clean_text(value), flags=re.IGNORECASE)) if x]


def normalize_instrument(value) -> str:
    text = clean_text(value).lower()
    if not text or text.startswith(("blm", "belum")):
        return "Tidak diketahui"
    return INSTRUMENT_ALIASES.get(text, text.title())


def parse_location(value) -> tuple[str, str]:
    """(jenis_lokasi, cabang). Visit/home visit tidak punya cabang."""
    text = clean_text(value).lower()
    if not text:
        return "TIDAK_DIKETAHUI", "Tidak diketahui"
    if "visit" in text or text in {"rumah"}:
        return "VISIT", "Visit"
    for branch in BRANCHES:
        if text.startswith(branch.lower()):
            return "STUDIO", branch
    if text == "studio":
        return "STUDIO", "Tidak diketahui"
    return "TIDAK_DIKETAHUI", "Tidak diketahui"


def parse_time(value) -> dict:
    """Sel waktu ke jam mulai/selesai (menit sejak 00:00).

    Teks dalam kurung dianggap revisi/catatan (mis. "15.30 (majukan ke 15.00)") dan hanya ditandai.
    Bila hanya ada jam mulai, durasi diasumsikan DEFAULT_DURATION_MIN.
    """
    text = clean_text(value)
    main = text.split("(")[0]
    times = [int(h) * 60 + int(m) for h, m in _TIME_RE.findall(main)]
    out = {"mulai": None, "selesai": None, "durasi_diasumsikan": False, "waktu_ada_revisi": "(" in text}
    if not times:
        return out
    start = times[0]
    end = times[1] if len(times) > 1 and times[1] > start else None
    if end is None:
        end = start + DEFAULT_DURATION_MIN
        out["durasi_diasumsikan"] = True
    out.update(mulai=start, selesai=end)
    return out


def _minutes_to_hhmm(minutes) -> str:
    if minutes is None or pd.isna(minutes):
        return ""
    minutes = int(minutes)
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


_NAME_NOISE = re.compile(
    r"\b(trial|thn|tahun|drum|gitar|keyboard|piano|biola|vokal|rindik)\b|\d+", re.IGNORECASE
)


def participant_names(raw_name: str) -> list[str]:
    """Pisahkan peserta kelas bersama ("A dan B", "A & B", "Ortu (A dan B)") dan bersihkan catatan di nama."""
    text = clean_text(raw_name)
    inside = re.findall(r"\(([^)]*)\)", text)
    outside = re.sub(r"\([^)]*\)", " ", text)
    # "Ortu (Ana dan Ani)": peserta sebenarnya ada di dalam kurung.
    if inside and re.search(r"\s(dan|&)\s", inside[0]) and not re.search(r"\s(dan|&)\s", outside):
        outside = inside[0]
    parts = re.split(r"\s+(?:dan|&)\s+", outside, flags=re.IGNORECASE)
    names = []
    for part in parts:
        part = part.split("/")[0]  # "Nama/Alias": alias untuk orang yang sama
        part = _NAME_NOISE.sub(" ", part)
        part = re.sub(r"\s+", " ", part).strip().lower()
        if part:
            names.append(part)
    return names


def _student_id(salt: str, phone: str, name_key: str) -> str:
    return _hash_id("S", salt, phone, name_key)


def _family_id(salt: str, phone: str) -> str:
    return _hash_id("F", salt, phone) if phone else ""


# ---------------------------------------------------------------- pembaca sheet

def _excel(xlsx) -> pd.ExcelFile:
    return xlsx if isinstance(xlsx, pd.ExcelFile) else pd.ExcelFile(xlsx)


def _read_sheet(xlsx, sheet: str, header_row: int = 0) -> pd.DataFrame:
    return pd.read_excel(xlsx, sheet_name=sheet, header=header_row, dtype=object)


def _day_sheet_name(xlsx_sheets: list[str], day: str) -> str | None:
    return next((s for s in xlsx_sheets if s.split()[0].lower() == day.lower()), None)


RAW_DAY_COLUMNS = ["nama", "instrumen", "pengajar", "waktu", "hp", "lokasi", "catatan"]


def read_day_sheets(xlsx) -> pd.DataFrame:
    """Baris mentah 7 sheet per hari, hanya di dalam batas tabel jadwal.

    PERHATIAN: hasilnya masih berisi nama, nomor HP, dan catatan bebas. Jangan disimpan atau ditampilkan utuh.
    Kolom tambahan: hari, baris_excel, blok_pengganti (di bawah judul "Jadwal Pengganti Sementara"),
    baris_penanda (judul blok/catatan, bukan sesi).
    """
    xlsx = _excel(xlsx)
    rows = []
    for day in DAY_SHEETS:
        sheet = _day_sheet_name(xlsx.sheet_names, day)
        if sheet is None:
            continue
        df = _read_sheet(xlsx, sheet).iloc[:, :7]
        df.columns = RAW_DAY_COLUMNS
        is_replacement, last_filled = False, 0
        for idx, row in df.iterrows():
            if not any(clean_text(v) for v in row.values):
                continue
            # Di bawah tabel jadwal ada catatan lepas (materi, pembayaran) setelah jeda baris kosong panjang.
            if idx - last_filled > MAX_EMPTY_GAP:
                break
            last_filled = idx
            name = clean_text(row["nama"]).lower()
            if name.startswith("jadwal pengganti"):
                is_replacement = True
            marker = name.startswith(("jadwal pengganti", "note")) or not clean_text(row["pengajar"])
            rows.append({**row.to_dict(), "hari": day, "baris_excel": idx + 2,
                         "blok_pengganti": is_replacement, "baris_penanda": marker})
    return pd.DataFrame(rows)


def build_schedule(raw: pd.DataFrame, salt: str) -> tuple[pd.DataFrame, pd.DataFrame, dict]:
    """Baris mentah per hari ke tabel sesi dan tabel peserta. Kembalikan juga statistik untuk laporan validasi."""
    sessions, participants = [], []
    stats = {"baris_mentah": len(raw), "baris_penanda_atau_kosong": int(raw["baris_penanda"].sum()),
             "waktu_tidak_terbaca": 0}
    for _, row in raw[~raw["baris_penanda"]].iterrows():
        day, name, is_replacement = row["hari"], clean_text(row["nama"]), row["blok_pengganti"]
        t = parse_time(row["waktu"])
        if t["mulai"] is None:
            stats["waktu_tidak_terbaca"] += 1
        loc_type, branch = parse_location(row["lokasi"])
        phone = normalize_phone(row["hp"])
        names = participant_names(name)
        session_id = f"{day[:3].upper()}-{row['baris_excel']:03d}"  # nomor baris Excel, untuk ditelusuri ke sumber
        sessions.append({
            "id_sesi": session_id,
            "hari": day,
            "urutan_hari": DAY_ORDER[day],
            "jam_mulai": _minutes_to_hhmm(t["mulai"]),
            "jam_selesai": _minutes_to_hhmm(t["selesai"]),
            "mulai_menit": t["mulai"],
            "selesai_menit": t["selesai"],
            "durasi_menit": (t["selesai"] - t["mulai"]) if t["mulai"] is not None else None,
            "durasi_diasumsikan": t["durasi_diasumsikan"],
            "waktu_ada_revisi": t["waktu_ada_revisi"],
            "pengajar": normalize_teacher(row["pengajar"]),
            "instrumen": normalize_instrument(row["instrumen"]),
            "jenis_lokasi": loc_type,
            "cabang": branch,
            "jenis_jadwal": "PENGGANTI" if is_replacement else "REGULER",
            "is_trial": bool(re.search(r"\btrial\b", name, re.IGNORECASE)),
            "jumlah_peserta": max(len(names), 1),
            "family_id": _family_id(salt, phone),
            "hp_tersedia": bool(phone),
            "ada_catatan": bool(clean_text(row["catatan"])),
        })
        for key in names or ["tanpa-nama"]:
            participants.append({"id_sesi": session_id, "student_id": _student_id(salt, phone, key)})
    sessions_df = pd.DataFrame(sessions)
    sessions_df["mulai_menit"] = sessions_df["mulai_menit"].astype("Int64")
    sessions_df["selesai_menit"] = sessions_df["selesai_menit"].astype("Int64")
    sessions_df["durasi_menit"] = sessions_df["durasi_menit"].astype("Int64")
    return sessions_df, pd.DataFrame(participants).drop_duplicates(), stats


def build_active_list(xlsx, salt: str) -> pd.DataFrame:
    """Sheet 'Siswa Aktif' (rekap manual) sebagai pembanding validasi: student_id per hari."""
    df = _read_sheet(xlsx, "Siswa Aktif").iloc[:, :7]
    df.columns = ["nama", "instrumen", "pengajar", "hari", "waktu", "hp", "lokasi"]
    rows = []
    for _, row in df.iterrows():
        name, day = clean_text(row["nama"]), clean_text(row["hari"]).title()
        if not name or day not in DAY_ORDER:
            continue
        phone = normalize_phone(row["hp"])
        for key in participant_names(name):
            rows.append({"student_id": _student_id(salt, phone, key), "hari": day,
                         "instrumen": normalize_instrument(row["instrumen"])})
    return pd.DataFrame(rows).drop_duplicates()


def build_students(xlsx, salt: str) -> pd.DataFrame:
    """Sheet 'Database Siswa': status ACTIVE/OFF per siswa, tanpa nama dan nomor."""
    df = _read_sheet(xlsx, "Database Siswa")
    df = df.rename(columns=lambda c: clean_text(c))
    rows = []
    for _, row in df.iterrows():
        name = clean_text(row.get("Nama"))
        if not name:
            continue
        phone = normalize_phone(row.get("Kontak"))
        instruments = [normalize_instrument(x) for x in _split_list(row.get("Alat Musik"))]
        teachers = [normalize_teacher(x) for x in _split_list(row.get("Teacher"))]
        status = clean_text(row.get("Active/Off")).upper()
        for key in participant_names(name):
            rows.append({
                "student_id": _student_id(salt, phone, key),
                "family_id": _family_id(salt, phone),
                "pengajar_utama": teachers[0] if teachers else "Tidak diketahui",
                "instrumen_utama": instruments[0] if instruments else "Tidak diketahui",
                "jumlah_instrumen": max(len(instruments), 1),
                "lokasi": clean_text(row.get("Studio/Rumah")).title() or "Tidak diketahui",
                "status": status if status in {"ACTIVE", "OFF"} else "TIDAK_DIKETAHUI",
            })
    out = pd.DataFrame(rows).drop_duplicates("student_id")
    family_size = out.loc[out["family_id"] != "", "family_id"].value_counts()
    out["ukuran_keluarga"] = out["family_id"].map(family_size).fillna(1).astype(int)
    return out


def build_trials(xlsx, salt: str, sessions: pd.DataFrame, participants: pd.DataFrame) -> pd.DataFrame:
    """Sheet 'Follow Up Trial'. `terdaftar_reguler` adalah inferensi: siswa muncul di jadwal reguler non-trial."""
    df = _read_sheet(xlsx, "Follow Up Trial").iloc[:, :8]
    df.columns = ["nama", "instrumen", "pengajar", "waktu_trial", "status_waktu", "hp", "lokasi", "hasil"]
    regular_ids = set(participants.merge(
        sessions.loc[~sessions["is_trial"], ["id_sesi"]], on="id_sesi")["student_id"])
    rows = []
    for _, row in df.iterrows():
        if not any(clean_text(v) for v in row.values):
            continue
        phone = normalize_phone(row["hp"])
        names = participant_names(row["nama"]) or ["tanpa-nama"]
        result_raw = clean_text(row["hasil"]).lower()
        result = next((v for k, v in TRIAL_RESULT.items() if result_raw.startswith(k)), "KOSONG")
        _, branch = parse_location(row["lokasi"])
        for key in names:
            sid = _student_id(salt, phone, key)
            rows.append({
                "student_id": sid,
                "family_id": _family_id(salt, phone),
                "instrumen": normalize_instrument(row["instrumen"]),
                "pengajar": normalize_teacher(row["pengajar"]),
                "cabang": branch,
                "hasil_tercatat": result,
                "terdaftar_reguler": sid in regular_ids,
            })
    return pd.DataFrame(rows)


def build_teachers(xlsx, sessions: pd.DataFrame) -> pd.DataFrame:
    """Tabel pengajar dari 'Data Pengajar' (tanpa nomor HP) + pengajar yang hanya muncul di jadwal."""
    df = _read_sheet(xlsx, "Data Pengajar").iloc[:, :3]
    df.columns = ["pengajar", "instrumen", "cabang"]
    rows = []
    for _, row in df.iterrows():
        name = clean_text(row["pengajar"])
        if name.lower() == "studio" or (name and not clean_text(row["instrumen"])):
            break  # di bawahnya tabel alamat studio dan ketersediaan pengajar
        if not name or name.lower() == "teacher":
            continue
        rows.append({
            "pengajar": normalize_teacher(name),
            "instrumen": ", ".join(normalize_instrument(x) for x in _split_list(row["instrumen"])),
            "cabang": clean_text(row["cabang"]).replace("Studio ", ""),
            "ada_di_data_pengajar": True,
        })
    teachers = pd.DataFrame(rows)
    for name in sorted(set(sessions["pengajar"]) - set(teachers["pengajar"])):
        teachers.loc[len(teachers)] = {"pengajar": name, "instrumen": "", "cabang": "", "ada_di_data_pengajar": False}
    return teachers


def build_all(xlsx, salt: str) -> dict[str, pd.DataFrame | dict]:
    """Bangun semua tabel bersih dari file Excel mentah (path, file-like, atau pd.ExcelFile)."""
    xlsx = _excel(xlsx)  # parse sekali; file-like hasil upload tidak bisa dibaca ulang
    sessions, participants, stats = build_schedule(read_day_sheets(xlsx), salt)
    return {
        "jadwal": sessions,
        "peserta": participants,
        "siswa": build_students(xlsx, salt),
        "trial": build_trials(xlsx, salt, sessions, participants),
        "pengajar": build_teachers(xlsx, sessions),
        "siswa_aktif_rekap": build_active_list(xlsx, salt),
        "stats": stats,
    }


def save_clean(tables: dict, out_dir: str | Path) -> list[Path]:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    for name in ["jadwal", "peserta", "siswa", "trial", "pengajar"]:
        path = out_dir / f"{name}.csv"
        tables[name].to_csv(path, index=False)
        written.append(path)
    return written


def load_clean(clean_dir: str | Path) -> dict[str, pd.DataFrame]:
    clean_dir = Path(clean_dir)
    return {name: pd.read_csv(clean_dir / f"{name}.csv") for name in ["jadwal", "peserta", "siswa", "trial", "pengajar"]}


# ---------------------------------------------------------------- analisis

def occupancy(sessions: pd.DataFrame, bucket_min: int = 30) -> pd.DataFrame:
    """Jumlah sesi berjalan bersamaan per hari, cabang, dan interval waktu."""
    rows = []
    valid = sessions.dropna(subset=["mulai_menit", "selesai_menit"])
    for _, s in valid.iterrows():
        start = int(s["mulai_menit"]) // bucket_min * bucket_min
        for t in range(start, int(s["selesai_menit"]), bucket_min):
            rows.append({"hari": s["hari"], "urutan_hari": s["urutan_hari"], "cabang": s["cabang"],
                         "jam": _minutes_to_hhmm(t), "sesi": 1, "peserta": s["jumlah_peserta"]})
    if not rows:
        return pd.DataFrame(columns=["hari", "urutan_hari", "cabang", "jam", "sesi", "peserta"])
    return (pd.DataFrame(rows).groupby(["hari", "urutan_hari", "cabang", "jam"], as_index=False)
            [["sesi", "peserta"]].sum().sort_values(["urutan_hari", "jam"]))


def teacher_load(sessions: pd.DataFrame, participants: pd.DataFrame) -> pd.DataFrame:
    """Beban mengajar per minggu. Kelas bersama dihitung satu kali (SOP 4.3/10.2)."""
    s = sessions.dropna(subset=["durasi_menit"])
    students = participants.merge(s[["id_sesi", "pengajar"]], on="id_sesi").groupby("pengajar")["student_id"].nunique()
    load = s.groupby("pengajar").agg(
        sesi_per_minggu=("id_sesi", "count"),
        jam_per_minggu=("durasi_menit", lambda x: x.sum() / 60),
        sesi_visit=("jenis_lokasi", lambda x: (x == "VISIT").sum()),
        sesi_kelas_bersama=("jumlah_peserta", lambda x: (x > 1).sum()),
        hari_mengajar=("hari", "nunique"),
    )
    load["siswa_unik"] = students
    return load.fillna(0).sort_values("jam_per_minggu", ascending=False).reset_index()


def peak_concurrency(occ: pd.DataFrame) -> pd.DataFrame:
    """Puncak sesi bersamaan per cabang, beserta kapan terjadinya."""
    if occ.empty:
        return occ
    idx = occ.groupby("cabang")["sesi"].idxmax()
    peaks = occ.loc[idx, ["cabang", "sesi", "hari", "jam"]].rename(columns={"sesi": "puncak_sesi_bersamaan"})
    return peaks.sort_values("puncak_sesi_bersamaan", ascending=False).reset_index(drop=True)


def slots_over(occ: pd.DataFrame, branch: str, rooms: int) -> pd.DataFrame:
    """Interval waktu di cabang tertentu yang sesi bersamaannya melebihi jumlah ruang."""
    return occ[(occ["cabang"] == branch) & (occ["sesi"] > rooms)].reset_index(drop=True)


def teacher_conflicts(sessions: pd.DataFrame) -> pd.DataFrame:
    """Pasangan sesi yang jamnya tumpang-tindih untuk pengajar yang sama di hari yang sama."""
    s = sessions.dropna(subset=["mulai_menit"])
    pairs = s.merge(s, on=["hari", "pengajar"], suffixes=("_a", "_b"))
    pairs = pairs[(pairs["id_sesi_a"] < pairs["id_sesi_b"])
                  & (pairs["mulai_menit_a"] < pairs["selesai_menit_b"])
                  & (pairs["mulai_menit_b"] < pairs["selesai_menit_a"])]
    return pairs[["hari", "pengajar", "id_sesi_a", "jam_mulai_a", "jenis_jadwal_a", "cabang_a",
                  "id_sesi_b", "jam_mulai_b", "jenis_jadwal_b", "cabang_b"]].reset_index(drop=True)


def _md_table(df: pd.DataFrame) -> str:
    if df.empty:
        return "_Tidak ada._\n"
    cols = list(df.columns)
    lines = ["| " + " | ".join(map(str, cols)) + " |", "|" + "---|" * len(cols)]
    lines += ["| " + " | ".join(str(v) for v in row) + " |" for row in df.itertuples(index=False)]
    return "\n".join(lines) + "\n"


def validation_report(tables: dict) -> str:
    """Laporan validasi data (Markdown) dari hasil build_all."""
    j, p, siswa, stats = tables["jadwal"], tables["peserta"], tables["siswa"], tables["stats"]
    reg = p.merge(j.loc[j["jenis_jadwal"] == "REGULER", ["id_sesi", "hari"]], on="id_sesi")[["student_id", "hari"]].drop_duplicates()
    rekap = tables["siswa_aktif_rekap"][["student_id", "hari"]].drop_duplicates()
    cmp = rekap.merge(reg, how="outer", indicator=True)["_merge"].value_counts()
    conflicts = teacher_conflicts(j)
    load = teacher_load(j[(j["jenis_jadwal"] == "REGULER") & ~j["is_trial"]], p)
    sop = pd.DataFrame({"pengajar": list(SOP_TEACHER_HOURS), "jam_rekap_sop": list(SOP_TEACHER_HOURS.values())})
    sop = sop.merge(load[["pengajar", "jam_per_minggu"]], on="pengajar", how="outer")
    sop["jam_per_minggu"] = sop["jam_per_minggu"].round(1)
    sop["estimasi_4_minggu"] = (sop["jam_per_minggu"] * 4).round(1)
    unknown = lambda col: j.loc[j[col].isin(["Tidak diketahui", "TIDAK_DIKETAHUI"]), "id_sesi"].tolist()

    out = ["# Laporan Validasi Data", "",
           "Dihasilkan otomatis oleh `src/ssg_data.py` (`validation_report`). Jangan diedit manual; jalankan ulang notebook 01.", "",
           "## 1. Jumlah baris", "",
           f"- Baris terisi di 7 sheet per hari: **{stats['baris_mentah']}**",
           f"- Baris penanda/judul blok yang dilewati: **{stats['baris_penanda_atau_kosong']}**",
           f"- Sesi hasil cleaning (`jadwal.csv`): **{len(j)}** ({(j['jenis_jadwal'] == 'REGULER').sum()} reguler, {(j['jenis_jadwal'] == 'PENGGANTI').sum()} pengganti, {int(j['is_trial'].sum())} trial)",
           f"- Baris peserta (`peserta.csv`): **{len(p)}**; sesi dengan lebih dari 1 peserta: **{int((j['jumlah_peserta'] > 1).sum())}**",
           f"- Siswa di Database Siswa (`siswa.csv`): **{len(siswa)}**",
           f"- Baris Follow Up Trial (`trial.csv`): **{len(tables['trial'])}**", "",
           "## 2. Kualitas kolom", "",
           f"- Waktu tidak terbaca: **{stats['waktu_tidak_terbaca']}** sesi {j.loc[j['mulai_menit'].isna(), 'id_sesi'].tolist()}",
           f"- Durasi diasumsikan {DEFAULT_DURATION_MIN} menit (sel waktu hanya berisi jam mulai): **{int(j['durasi_diasumsikan'].sum())}** sesi",
           f"- Sel waktu berisi revisi dalam kurung: **{int(j['waktu_ada_revisi'].sum())}** sesi",
           f"- Lokasi tidak diketahui: {unknown('cabang')}",
           f"- Instrumen tidak diketahui: {unknown('instrumen')}",
           f"- Sesi tanpa nomor HP terbaca (ID siswa hanya dari nama): **{int((~j['hp_tersedia']).sum())}**",
           f"- Pengajar di jadwal tetapi tidak ada di sheet Data Pengajar: {tables['pengajar'].loc[~tables['pengajar']['ada_di_data_pengajar'], 'pengajar'].tolist()}", "",
           "## 3. Konsistensi sheet per hari vs sheet 'Siswa Aktif'", "",
           "Kunci pembanding: (student_id, hari) pada jadwal reguler.", "",
           f"- Cocok di keduanya: **{cmp.get('both', 0)}**",
           f"- Hanya di rekap Siswa Aktif: **{cmp.get('left_only', 0)}**",
           f"- Hanya di sheet per hari: **{cmp.get('right_only', 0)}**", "",
           "Selisih berarti rekap manual tidak sinkron dengan jadwal harian, atau penulisan nama/nomor berbeda di dua sheet.", "",
           "## 4. Bentrok jadwal pengajar di data existing", "",
           "Pasangan sesi dengan pengajar sama, hari sama, dan jam tumpang-tindih:", "",
           _md_table(conflicts), "",
           "## 5. Jam mengajar vs rekap historis SOP BAB 10.3", "",
           "Jam per minggu dihitung dari sesi reguler non-trial; kelas bersama dihitung satu kali. Periode rekap SOP tidak disebutkan, jadi estimasi 4 minggu hanya pembanding kasar.", "",
           _md_table(sop.fillna("-")),
           ]
    return "\n".join(out)
