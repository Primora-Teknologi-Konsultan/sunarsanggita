"""Tes tidak boleh terpengaruh data-science/.env atau peta pengajar milik developer."""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
import ssg_data as d  # noqa: E402


@pytest.fixture(autouse=True, scope="session")
def no_local_config():
    with pytest.MonkeyPatch.context() as mp:
        mp.setattr(d, "ENV_FILE", Path("tidak-ada.env"))
        mp.delenv("SSG_TEACHER_MAP", raising=False)
        yield
