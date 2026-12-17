"""Skor risiko dengan model tersimpan (DATA DUMMY).

Contoh:  python src/models/predict_model.py --tanggal 2026-11-28
         python src/models/predict_model.py --trial 2026-10-01
"""
import argparse

import joblib
import pandas as pd

from train_model import MODELS, PROCESSED, build_features, finalize, load, trial_features


def _with_placeholder(t, day):
    """Sesi yang belum dicatat pada `day` diberi nilai sementara agar bisa dibuatkan fitur.

    Nilai itu tidak masuk riwayat: riwayat hanya memakai sesi yang selesai sebelum H-1.
    """
    slot, e = t["slot_jadwal"], t["pendaftaran"].copy()
    on_day = slot[(slot["waktu_mulai"].str[:10] == day) & (slot["status"] != "DIBATALKAN")]["id"]
    pending = (e["id_slot"].isin(on_day) & (e["status_konfirmasi"] != "DIBATALKAN")
               & (e["status_kehadiran"] == "BELUM_DICATAT"))
    e.loc[pending, "status_kehadiran"] = "HADIR"
    return {**t, "pendaftaran": e}


def predict_no_show(t, day):
    """Risiko tidak hadir untuk semua pendaftaran aktif pada tanggal `day`, tertinggi dulu."""
    bundle = joblib.load(MODELS / "no_show_model.pkl")
    features = build_features(_with_placeholder(t, day))
    rows = features[features["waktu_mulai"].dt.strftime("%Y-%m-%d") == day]
    if rows.empty:
        return pd.DataFrame(columns=["id_pendaftaran", "siswa", "jam", "risiko_tidak_hadir"])
    return pd.DataFrame({
        "id_pendaftaran": rows["id_pendaftaran"],
        "siswa": rows["id_siswa"].map(t["siswa"].set_index("id")["nama_siswa"]),
        "jam": rows["waktu_mulai"].dt.strftime("%H:%M"),
        "risiko_tidak_hadir": bundle["model"].predict_proba(rows[bundle["fitur"]])[:, 1],
    }).sort_values("risiko_tidak_hadir", ascending=False).reset_index(drop=True)


def predict_trial(t, since):
    """Peluang lanjut les untuk trial sejak `since`, tanpa dan dengan follow-up."""
    bundle = joblib.load(MODELS / "trial_model.pkl")
    rows = trial_features(t)
    rows = rows[rows["waktu_mulai"].dt.strftime("%Y-%m-%d") >= since]
    out = pd.DataFrame({"siswa": rows["id_siswa"].map(t["siswa"].set_index("id")["nama_siswa"]),
                        "instrumen": rows["instrumen"], "hadir_trial": rows["hadir_trial"]})
    for label, flag in [("tanpa_follow_up", 0), ("dengan_follow_up", 1)]:
        out[label] = bundle["model"].predict_proba(rows.assign(follow_up=flag)[bundle["fitur"]])[:, 1]
    return out.sort_values("dengan_follow_up", ascending=False).reset_index(drop=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--tanggal", help="YYYY-MM-DD: risiko tidak hadir pada tanggal itu")
    group.add_argument("--trial", help="YYYY-MM-DD: peluang lanjut untuk trial sejak tanggal itu")
    args = parser.parse_args()
    t = finalize(load(PROCESSED))
    result = predict_no_show(t, args.tanggal) if args.tanggal else predict_trial(t, args.trial)
    print(result.drop(columns="id_pendaftaran", errors="ignore").head(10).round(3).to_string(index=False))


if __name__ == "__main__":
    main()
