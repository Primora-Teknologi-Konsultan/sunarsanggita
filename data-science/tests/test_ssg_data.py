"""Self-check parser. Jalankan: python tests/test_ssg_data.py (atau pytest)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import pandas as pd  # noqa: E402
import ssg_data as d  # noqa: E402


def test_parse_time():
    assert d.parse_time("14.00-14.30")["mulai"] == 14 * 60
    assert d.parse_time("14.00-14.30")["selesai"] == 14 * 60 + 30
    t = d.parse_time("15.30 (majukan ke 15.00)")
    assert (t["mulai"], t["waktu_ada_revisi"], t["durasi_diasumsikan"]) == (15 * 60 + 30, True, True)
    assert d.parse_time("18.30–20.30")["selesai"] == 20 * 60 + 30  # en-dash
    assert d.parse_time("10.00 (1 Jam)")["selesai"] == 11 * 60
    assert d.parse_time("")["mulai"] is None


def test_normalize_phone():
    # Nomor palsu. Format meniru data asli: karakter tak terlihat, +62, non-breaking hyphen, float.
    weird = chr(0x202A) + "+62" + chr(0xA0) + "811" + chr(0x2011) + "222" + chr(0x2011) + "333" + chr(0x202C)
    assert d.normalize_phone("0812-1111-2222") == "6281211112222"
    assert d.normalize_phone(weird) == "62811222333"
    assert d.normalize_phone(8111222333.0) == "628111222333"
    assert d.normalize_phone("0813-4444-5555/ 0813-0000-0000") == "6281344445555"
    assert d.normalize_phone("bukan nomor") == ""


def test_participant_names():
    # Nama palsu, pola meniru data asli.
    assert d.participant_names("budi dan sari") == ["budi", "sari"]
    assert d.participant_names("Ortu (Ana dan Ani)") == ["ana", "ani"]
    assert d.participant_names("Toni (adik kak rina)") == ["toni"]
    assert d.participant_names("Mira trial 18 thn") == ["mira"]
    assert d.participant_names("Raka drum") == d.participant_names("Raka")


def test_parse_location():
    assert d.parse_location("Home visit") == ("VISIT", "Visit")
    assert d.parse_location("Tabanan, ada acara") == ("STUDIO", "Tabanan")
    assert d.parse_location("") == ("TIDAK_DIKETAHUI", "Tidak diketahui")


def test_occupancy_counts_overlap_once_per_bucket():
    s = pd.DataFrame([
        {"id_sesi": "A", "hari": "Senin", "urutan_hari": 0, "cabang": "Soka", "mulai_menit": 600, "selesai_menit": 660, "jumlah_peserta": 1},
        {"id_sesi": "B", "hari": "Senin", "urutan_hari": 0, "cabang": "Soka", "mulai_menit": 630, "selesai_menit": 690, "jumlah_peserta": 2},
    ])
    occ = d.occupancy(s).set_index("jam")
    assert occ.loc["10:00", "sesi"] == 1 and occ.loc["10:30", "sesi"] == 2 and occ.loc["11:00", "sesi"] == 1
    assert occ.loc["10:30", "peserta"] == 3


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
