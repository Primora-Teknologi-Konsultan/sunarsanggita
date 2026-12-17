"""Fitur untuk memprediksi risiko tidak hadir (DATA DUMMY).

Titik prediksi: H-1 (24 jam sebelum sesi), sesudah pengingat dikirim. Semua fitur sudah diketahui saat itu.
Jalankan:  python src/features/build_features.py   (daftar fitur + uji kebocoran)
"""
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
from clean_data import PROCESSED, finalize, load  # noqa: E402

CUTOFF = pd.Timedelta(hours=24)
TARGET = "tidak_hadir"
META = ["id_pendaftaran", "id_siswa", "waktu_mulai"]  # bukan fitur
CATEGORICAL = ["jenis_sesi", "jenis_lokasi", "studio", "instrumen"]
NUMERIC = {
    "jam_mulai": "jam mulai sesi",
    "hari": "hari (0 = Senin)",
    "akhir_pekan": "Sabtu/Minggu",
    "durasi_menit": "durasi sesi",
    "kapasitas": "kapasitas slot",
    "pengingat_terkirim": "pengingat H-1 berstatus TERKIRIM",
    "punya_wali": "siswa punya wali",
    "usia": "usia saat sesi (boleh kosong)",
    "hari_sejak_terdaftar": "lama menjadi siswa",
    "riwayat_sesi": "sesi tercatat yang selesai sebelum H-1",
    "riwayat_tidak_hadir": "jumlah tidak hadir sebelum H-1",
    "rasio_tidak_hadir": "riwayat_tidak_hadir / riwayat_sesi (0 bila belum ada)",
}
FEATURES = CATEGORICAL + list(NUMERIC)


def build_features(t):
    """Satu baris per pendaftaran yang kehadirannya tercatat, urut waktu."""
    enrolled = t["pendaftaran"].query("status_kehadiran != 'BELUM_DICATAT'")
    df = enrolled[["id", "id_slot", "id_siswa", "status_kehadiran"]].rename(columns={"id": "id_pendaftaran"})
    df = df.merge(t["slot_jadwal"].rename(columns={"id": "id_slot"})[
        ["id_slot", "waktu_mulai", "waktu_selesai", "id_instrumen", "id_studio",
         "jenis_lokasi", "jenis_sesi", "kapasitas"]], on="id_slot")
    df = df.merge(t["siswa"].rename(columns={"id": "id_siswa", "created_at": "terdaftar"})[
        ["id_siswa", "id_wali", "tanggal_lahir", "terdaftar"]], on="id_siswa")
    for column in ["waktu_mulai", "waktu_selesai", "terdaftar"]:
        df[column] = pd.to_datetime(df[column])
    start = df["waktu_mulai"]

    df[TARGET] = (df["status_kehadiran"] == "TIDAK_HADIR").astype(int)
    df["instrumen"] = df["id_instrumen"].map(t["instrumen"].set_index("id")["nama_instrumen"])
    df["studio"] = df["id_studio"].map(t["studio"].set_index("id")["nama_studio"]).fillna("VISIT")
    df["jam_mulai"] = start.dt.hour + start.dt.minute / 60
    df["hari"] = start.dt.weekday
    df["akhir_pekan"] = (df["hari"] >= 5).astype(int)
    df["durasi_menit"] = (df["waktu_selesai"] - start).dt.total_seconds() / 60
    df["kapasitas"] = df["kapasitas"].astype(int)
    sent = t["notifikasi"].query("jenis == 'PENGINGAT' and status == 'TERKIRIM'")["id_pendaftaran"]
    df["pengingat_terkirim"] = df["id_pendaftaran"].isin(sent).astype(int)
    df["punya_wali"] = df["id_wali"].notna().astype(int)
    born = pd.to_datetime(df["tanggal_lahir"]).dt.tz_localize(start.dt.tz)
    df["usia"] = np.floor((start - born).dt.days / 365.25)
    df["hari_sejak_terdaftar"] = (start - df["terdaftar"]).dt.days

    # riwayat: hanya sesi siswa yang sama yang sudah selesai sebelum titik prediksi
    history = df[["id_siswa", "waktu_selesai", TARGET]].sort_values("waktu_selesai", kind="stable")
    history["riwayat_sesi"] = history.groupby("id_siswa").cumcount() + 1
    history["riwayat_tidak_hadir"] = history.groupby("id_siswa")[TARGET].cumsum()
    df["batas"] = start - CUTOFF
    df = pd.merge_asof(df.sort_values("batas", kind="stable"), history.drop(columns=TARGET),
                       left_on="batas", right_on="waktu_selesai", by="id_siswa", suffixes=("", "_riwayat"))
    counts = ["riwayat_sesi", "riwayat_tidak_hadir"]
    df[counts] = df[counts].fillna(0).astype(int)
    df["rasio_tidak_hadir"] = df["riwayat_tidak_hadir"] / df["riwayat_sesi"].clip(lower=1)

    df = df.sort_values(["waktu_mulai", "id_pendaftaran"]).reset_index(drop=True)
    return df[META + FEATURES + [TARGET]]


def check_no_leak(t, split="2026-06-01"):
    """Acak semua hasil mulai tanggal `split` dan status siswa; fitur sebelum split+24 jam harus sama."""
    rng = np.random.default_rng(0)
    changed = dict(t)
    start = t["pendaftaran"]["id_slot"].map(t["slot_jadwal"].set_index("id")["waktu_mulai"])
    enrolled = t["pendaftaran"].copy()
    future = (start >= split) & (enrolled["status_kehadiran"] != "BELUM_DICATAT")
    enrolled.loc[future, "status_kehadiran"] = rng.choice(["HADIR", "TIDAK_HADIR"], future.sum())
    changed["pendaftaran"] = enrolled
    changed["siswa"] = t["siswa"].assign(status="AKTIF", updated_at=None)

    before, after = build_features(t), build_features(changed)
    # sengaja tidak memakai CUTOFF, agar uji gagal bila titik prediksi digeser ke masa depan
    limit = pd.Timestamp(split + "T00:00:00+08:00") + pd.Timedelta(hours=24)
    mask = before["waktu_mulai"] < limit
    pd.testing.assert_frame_equal(before.loc[mask, META + FEATURES], after.loc[mask, META + FEATURES])
    flipped = int((before[TARGET] != after[TARGET]).sum())
    assert flipped > 0, "uji tidak mengubah apa pun"
    return int(mask.sum()), flipped


def main():
    t = finalize(load(PROCESSED))
    df = build_features(t)
    print(f"{len(df)} baris, {len(FEATURES)} fitur, tidak hadir {df[TARGET].mean():.3f}")
    for name in CATEGORICAL:
        print(f"  {name:22s} kategori: {', '.join(sorted(df[name].unique()))}")
    for name, note in NUMERIC.items():
        print(f"  {name:22s} {note} | kosong {int(df[name].isna().sum())}, "
              f"korelasi target {df[name].corr(df[TARGET]):+.3f}")
    rows, flipped = check_no_leak(t)
    print(f"Uji kebocoran lolos: {flipped} hasil diubah, fitur {rows} baris tetap identik.")


if __name__ == "__main__":
    main()
