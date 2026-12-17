"""Tes pipeline end-to-end dengan Excel SINTETIS di memori (nama dan nomor palsu, bukan data SSG).

Jalankan: python -m pytest tests  (atau python tests/test_pipeline.py)
"""
import io
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "scripts"))
import pandas as pd  # noqa: E402
import pytest  # noqa: E402
import ssg_data as d  # noqa: E402

FAKE_NAMES = ["budi", "santoso", "sari", "tono", "mira", "lala"]
FAKE_PHONES = ["0812-1111-2222", "0813-3333-4444", "0814-5555-6666", "0815-7777-8888"]


def fake_workbook() -> io.BytesIO:
    day = pd.DataFrame([
        ["Budi Santoso", "Piano", "Bima", "10.00-11.00", FAKE_PHONES[0], "Soka", ""],
        ["Sari dan Tono", "Gitar", "Bima", "10.30", FAKE_PHONES[1], "Studio Soka", ""],  # kelas bersama, bentrok
        ["Mira trial", "Drum", "Tari", "11.00", FAKE_PHONES[2], "Subita", ""],
        ["Jadwal Pengganti Sementara", "", "", "", "", "", ""],
        ["Lala", "Vokal", "Tari", "13.00 (30 menit)", FAKE_PHONES[3], "Jl. Subita", "pindahan dari Selasa"],
    ], columns=["Nama", "Instrumen", "Teacher", "Waktu", "No. HP", "Lokasi", "Catatan"])
    students = pd.DataFrame([
        ["Budi Santoso", FAKE_PHONES[0], "Piano", "Bima", "Active", "Studio"],
        ["Budi Santoso", FAKE_PHONES[0], "Piano", "Bima", "Active", "Studio"],  # duplikat
        ["Sari dan Tono", FAKE_PHONES[1], "Gitar", "Bima", "Active", "Studio"],
        ["Mira", FAKE_PHONES[2], "Drum & Gitar", "Tari", "Off", "Studio"],
    ], columns=["Nama", "Kontak", "Alat Musik", "Teacher", "Active/Off", "Studio/Rumah"])
    trials = pd.DataFrame([
        ["Budi Santoso", "Piano", "Bima", "Senin 10.00", "", FAKE_PHONES[0], "Soka", "Lanjut"],
        ["Mira", "Drum", "Tari", "Senin 11.00", "", FAKE_PHONES[2], "Subita", "Belum konfirmasi"],
    ], columns=["Nama Siswa", "Instrumen", "Teacher", "Waktu Trial", "Status", "No. HP", "Lokasi", "Hasil"])
    active = pd.DataFrame([["Budi Santoso", "Piano", "Bima", "Senin", "10.00", FAKE_PHONES[0], "Soka"]],
                          columns=["Nama Siswa", "Instrumen", "Teacher", "Hari", "Waktu", "No. HP", "Lokasi"])
    teachers = pd.DataFrame([["Bima", "Piano, Gitar", "Studio Soka"]], columns=["Teacher", "Instrumen", "Cabang"])

    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as xw:
        day.to_excel(xw, sheet_name="Senin", index=False)
        students.to_excel(xw, sheet_name="Database Siswa", index=False)
        trials.to_excel(xw, sheet_name="Follow Up Trial", index=False)
        active.to_excel(xw, sheet_name="Siswa Aktif", index=False)
        teachers.to_excel(xw, sheet_name="Data Pengajar", index=False)
    buf.seek(0)
    return buf


def tables():
    return d.build_all(fake_workbook(), "salt-tes")


def test_build_all_schedule():
    t = tables()
    j, stats = t["jadwal"], t["stats"]
    assert len(j) == 4
    assert (j["jenis_jadwal"] == "PENGGANTI").sum() == 1 and int(j["is_trial"].sum()) == 1
    assert stats["baris_penanda_atau_kosong"] == 1 and stats["baris_tanpa_pengajar"] == []
    lala = j[j["jenis_jadwal"] == "PENGGANTI"].iloc[0]
    assert (lala["durasi_menit"], bool(lala["durasi_diasumsikan"]), lala["cabang"]) == (30, False, "Subita")
    assert len(t["peserta"]) == 5  # Budi, Sari, Tono, Mira, Lala
    assert j.loc[j["jumlah_peserta"] > 1, "cabang"].tolist() == ["Soka"]


def test_build_all_students_trials_teachers():
    t = tables()
    s = t["siswa"]
    assert len(s) == 4 and t["stats"]["siswa_duplikat_dibuang"] == 1
    assert sorted(s["ukuran_keluarga"]) == [1, 1, 2, 2]  # Sari dan Tono satu nomor
    assert s.loc[s["status"] == "OFF", "jumlah_instrumen"].tolist() == [2]
    trial = t["trial"].set_index("hasil_tercatat")
    assert bool(trial.loc["LANJUT", "terdaftar_reguler"]) is True  # Budi ada di jadwal reguler
    assert bool(trial.loc["BELUM_KONFIRMASI", "terdaftar_reguler"]) is False  # Mira hanya sesi trial
    p = t["pengajar"].set_index("pengajar")["ada_di_data_pengajar"]
    assert bool(p["Bima"]) is True and bool(p["Tari"]) is False


def test_outputs_contain_no_pii():
    t = tables()
    text = "\n".join(t[k].to_csv(index=False) for k in ["jadwal", "peserta", "siswa", "trial", "pengajar"])
    text += d.validation_report(t)
    for name in FAKE_NAMES:
        assert not re.search(rf"\b{name}\b", text, re.IGNORECASE), name
    for phone in FAKE_PHONES:
        assert d.normalize_phone(phone) not in text and phone not in text


def test_teacher_load_counts_shared_class_once():
    t = tables()
    j = t["jadwal"]
    load = d.teacher_load(j[(j["jenis_jadwal"] == "REGULER") & ~j["is_trial"]], t["peserta"]).set_index("pengajar")
    bima = load.loc["Bima"]
    assert bima["sesi_per_minggu"] == 2 and bima["jam_per_minggu"] == 2.0  # bukan 3 jam
    assert bima["siswa_unik"] == 3 and bima["sesi_kelas_bersama"] == 1


def test_teacher_conflicts():
    j = tables()["jadwal"]
    c = d.teacher_conflicts(j)
    assert len(c) == 1 and c.iloc[0]["pengajar"] == "Bima"
    back_to_back = pd.DataFrame([
        {"id_sesi": "A", "hari": "Senin", "pengajar": "X", "mulai_menit": 600, "selesai_menit": 660},
        {"id_sesi": "B", "hari": "Senin", "pengajar": "X", "mulai_menit": 660, "selesai_menit": 720},
    ]).assign(jam_mulai="", jenis_jadwal="REGULER", cabang="Soka")
    assert d.teacher_conflicts(back_to_back).empty  # sesi berurutan bukan bentrok


def test_db_tables_on_empty_database():
    # Database produksi yang baru di-deploy: semua query kosong, dasbor tidak boleh crash.
    cols = {"sesi": ["id_sesi", "waktu_mulai", "waktu_selesai", "jenis_lokasi", "jenis_sesi", "pengajar", "instrumen",
                     "cabang"],
            "peserta": ["id_sesi", "student_id", "family_id"],
            "siswa": ["student_id", "family_id", "status_db", "instrumen_utama", "jumlah_instrumen", "pengajar_utama",
                      "lokasi"],
            "trial": ["student_id", "family_id", "instrumen", "pengajar", "jenis_lokasi", "cabang", "status_db",
                      "terdaftar_reguler"],
            "pengajar": ["pengajar", "instrumen", "cabang"], "ruang": ["cabang", "ruang"]}
    t = d.db_tables({k: pd.DataFrame(columns=v) for k, v in cols.items()})
    assert t["jadwal"].empty and t["ruang"] == {}
    assert d.occupancy(t["jadwal"]).empty and d.teacher_conflicts(t["jadwal"]).empty


def test_week_window_and_prisma_url():
    start, end = d.week_window("2026-12-16")  # Rabu
    assert str(start) == "2026-12-14 00:00:00+08:00" and (end - start).days == 7
    assert d._libpq_url("postgresql://u:p@db:5432/x?schema=public&sslmode=disable") == \
        "postgresql://u:p@db:5432/x?sslmode=disable"


def test_intent_dataset_has_no_template_leak():
    import make_intent_dataset as mid
    syn = mid.synthetic()
    assert syn.groupby("template_id")["split"].nunique().max() == 1
    assert not syn["teks"].duplicated().any()
    per_intent = syn.groupby("intent")["split"].unique()
    assert all(set(splits) == {"train", "test"} for splits in per_intent)
    other = syn[syn["intent"] == "lainnya"]
    assert all(set(splits) == {"train", "test"} for splits in other.groupby("subtopik")["split"].unique())
    # kosakata sampel OOD ai-service (transfer bank, paket belanja) tidak boleh diajarkan sebagai "lainnya"
    assert not other["teks"].str.contains("transfer|rekening|saldo|paket", case=False).any()
    assert not syn["teks"].str.lower().str.strip().duplicated().any()


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)


def test_teacher_map_replaces_names_with_codes(tmp_path, monkeypatch):
    with pytest.raises(RuntimeError):
        d.require_teacher_map()
    path = tmp_path / "peta.json"
    path.write_text('{"alias": {"kak bima": "Bima"}, "kode": {"Bima": "G01", "Tari": "G02"}, "jam_sop": {"G01": 14}}')
    monkeypatch.setenv("SSG_TEACHER_MAP", str(path))
    d.require_teacher_map()
    assert [d.normalize_teacher(x) for x in ["kak bima", "TARI ", "Bima/Tari", ""]] == ["G01", "G02", "G01/G02", "Tidak diketahui"]
    with pytest.raises(RuntimeError):
        d.normalize_teacher("Orang Baru")
    t = d.build_all(fake_workbook(), "salt-tes")
    assert set(t["pengajar"]["pengajar"]) == {"G01", "G02"}
    report = d.validation_report(t)
    assert "Bima" not in report and "G01" in report
