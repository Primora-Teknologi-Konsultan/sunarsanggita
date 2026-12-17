"""Bersihkan DATA DUMMY: data/raw -> data/interim -> data/processed.

Jalankan:  python src/data/clean_data.py
interim   = format diseragamkan dan duplikat dibuang.
processed = tipe dirapikan, urutan siap seed, lolos cek skema dan aturan bisnis.
"""
import re
from pathlib import Path

import pandas as pd

from generate_dummy_data import validate

ROOT = Path(__file__).resolve().parents[2]
RAW, INTERIM, PROCESSED = (ROOT / "data" / d for d in ("raw", "interim", "processed"))
SCHEMA = ROOT.parent / "backend" / "prisma" / "schema.prisma"

ENUM_COLUMNS = {
    "pengguna": ["role"], "siswa": ["status"], "pendaftaran": ["jenis", "status_konfirmasi", "status_kehadiran"],
    "slot_jadwal": ["jenis_lokasi", "status", "jenis_sesi"], "log_perubahan_jadwal": ["aksi"],
    "notifikasi": ["jenis", "penerima_tipe", "kanal", "status"],
}
PHONE_COLUMNS = ["no_whatsapp", "nomor_tujuan"]
TIME_COLUMNS = ["created_at", "updated_at", "waktu_mulai", "waktu_selesai",
                "waktu_dijadwalkan", "waktu_dikirim", "dibuat_pada"]
INT_COLUMNS = ["kapasitas", "kapasitas_maks", "jam_offset_pengingat", "jumlah_percobaan"]
LOCAL_TIME = re.compile(r"^(\d{2})/(\d{2})/(\d{4}) (\d{2}):(\d{2})$")
ISO_TIME = r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$"
# FOLLOW_UP_TRIAL belum ada di skema; tim backend akan menambahkannya.
PENDING_ENUM = {("notifikasi", "jenis"): {"FOLLOW_UP_TRIAL"}}


def load(folder):
    """Semua kolom dibaca sebagai teks agar nomor dan tanggal tidak diubah diam-diam."""
    return {f.stem: pd.read_csv(f, dtype=str) for f in sorted(folder.glob("*.csv"))}


def assess(tables):
    """Hitung masalah per tabel."""
    rows = []
    for name, df in tables.items():
        enum = sum(int((df[c].dropna() != df[c].dropna().str.strip().str.upper()).sum())
                   for c in ENUM_COLUMNS.get(name, []))
        times = sum(int((~df[c].dropna().str.match(ISO_TIME)).sum()) for c in TIME_COLUMNS if c in df)
        phones = sum(int((~df[c].dropna().str.match(r"^62\d+$")).sum()) for c in PHONE_COLUMNS if c in df)
        missing = int(df[["nama_panggilan", "tanggal_lahir", "alamat"]].isna().sum().sum()) if name == "siswa" else 0
        rows.append({"tabel": name, "baris": len(df), "duplikat": int(df.duplicated().sum()),
                     "enum": enum, "tanggal": times, "nomor_wa": phones, "kosong_opsional": missing})
    return pd.DataFrame(rows).set_index("tabel")


def standardize(tables):
    """Seragamkan format lalu buang duplikat (setelah seragam, agar salinan beda format ikut terbuang)."""
    clean = {}
    for name, df in tables.items():
        df = df.copy()
        for c in ENUM_COLUMNS.get(name, []):
            df[c] = df[c].str.strip().str.upper()
        for c in TIME_COLUMNS:
            if c in df:
                df[c] = df[c].str.replace(LOCAL_TIME, r"\3-\2-\1T\4:\5:00+08:00", regex=True)
        for c in PHONE_COLUMNS:
            if c in df:
                df[c] = df[c].str.replace(r"^\+", "", regex=True).str.replace(r"^0", "62", regex=True)
        clean[name] = df.drop_duplicates().reset_index(drop=True)
    return clean


def finalize(tables):
    """Tipe bilangan dan urutan baris aman untuk seed. Nilai opsional yang kosong tetap NULL."""
    final = {}
    for name, df in tables.items():
        df = df.copy()
        for c in INT_COLUMNS:
            if c in df:
                df[c] = pd.to_numeric(df[c]).astype("Int64")
        order = [c for c in ("created_at", "dibuat_pada", "id") if c in df]
        if order:
            df = df.sort_values(order)
        if name == "slot_jadwal":  # slot asal harus masuk sebelum penggantinya
            df = df.sort_values("id_slot_asal", key=lambda s: s.notna(), kind="stable")
        final[name] = df.reset_index(drop=True)
    return final


def check_schema(tables):
    """Daftar pelanggaran terhadap schema.prisma: kolom, wajib isi, enum, panjang teks."""
    text = SCHEMA.read_text(encoding="utf-8")
    enums = {n: set(body.split()) for n, body in re.findall(r"^enum (\w+) \{(.*?)\}", text, re.M | re.S)}
    models = {}
    for body in re.findall(r"^model \w+ \{(.*?)^\}", text, re.M | re.S):
        table = re.search(r'@@map\("(\w+)"\)', body).group(1)
        columns = {}
        for field, kind, optional, rest in re.findall(r"^\s+(\w+)\s+(\w+)(\?|\[\])?(.*)$", body, re.M):
            if optional == "[]" or not (kind in enums or kind in
                                        ("String", "Int", "Boolean", "DateTime", "Json")):
                continue  # relasi, bukan kolom
            mapped = re.search(r'@map\("(\w+)"\)', rest)
            length = re.search(r"VarChar\((\d+)\)", rest)
            columns[mapped.group(1) if mapped else field] = (
                kind, optional == "?", int(length.group(1)) if length else None)
        models[table] = columns

    problems = []
    for name, df in tables.items():
        columns = models[name]
        if set(df.columns) != set(columns):
            problems.append(f"{name}: kolom beda {sorted(set(df.columns) ^ set(columns))}")
        for c in set(df.columns) & set(columns):
            kind, optional, length = columns[c]
            values = df[c].dropna().astype(str)
            if not optional and len(values) != len(df):
                problems.append(f"{name}.{c}: wajib isi, ada {len(df) - len(values)} kosong")
            if kind in enums:
                bad = set(values) - enums[kind] - PENDING_ENUM.get((name, c), set())
                if bad:
                    problems.append(f"{name}.{c}: enum tidak dikenal {sorted(bad)}")
            if length and (values.str.len() > length).any():
                problems.append(f"{name}.{c}: lebih dari {length} karakter")
    return problems


def save(tables, folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name, df in tables.items():
        df.to_csv(folder / f"{name}.csv", index=False)


def main():
    raw = load(RAW)
    interim = standardize(raw)
    processed = finalize(interim)
    schema_problems = check_schema(processed)
    rule_violations = {k: v for k, v in validate(processed).items() if v}
    assert not schema_problems, schema_problems
    assert not rule_violations, rule_violations
    save(interim, INTERIM)
    save(processed, PROCESSED)
    print("== Sebelum ==", assess(raw).to_string(), sep="\n")
    print("== Sesudah ==", assess(processed).to_string(), sep="\n")
    print("Pelanggaran skema: 0 | pelanggaran aturan bisnis: 0")


if __name__ == "__main__":
    main()
