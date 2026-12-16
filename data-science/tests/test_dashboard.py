"""Smoke test dasbor Streamlit dengan data/clean bawaan repo (tanpa browser)."""
import sys
from pathlib import Path

from streamlit.testing.v1 import AppTest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
import ssg_data as d  # noqa: E402

APP = str(ROOT / "dashboard" / "app.py")
CLEAN = d.load_clean(ROOT / "data" / "clean")


def run_app() -> AppTest:
    at = AppTest.from_file(APP, default_timeout=60).run()
    assert not at.exception, [e.value for e in at.exception]
    return at


def test_kpi_hours_match_teacher_load_with_replacement():
    at = run_app()
    at.sidebar.checkbox[0].check().run()  # sertakan jadwal pengganti
    assert not at.exception
    kpi = next(m.value for m in at.metric if m.label.startswith("Jam mengajar"))
    j = CLEAN["jadwal"]
    # KPI dan grafik beban pengajar sama-sama tanpa trial
    assert float(kpi) == round(d.teacher_load(j[~j["is_trial"]], CLEAN["peserta"])["jam_per_minggu"].sum(), 1)


def test_filter_without_trials_does_not_break():
    at = run_app()
    empty = next(b for b in at.sidebar.multiselect[0].options if b not in set(CLEAN["trial"]["cabang"]))
    at.sidebar.multiselect[0].select(empty).run()
    assert not at.exception
    assert any("tidak ada trial" in c.value for c in at.caption)


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
            print("ok", name)
