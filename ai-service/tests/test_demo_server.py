from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient
import httpx
import pytest

import demo_server

TEST_INTERNAL_KEY = "demo-test-internal-key"


@pytest.fixture(autouse=True)
def reset_env(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("INTERNAL_API_KEY", TEST_INTERNAL_KEY)


def test_demo_page_served_without_internal_key():
    client = TestClient(demo_server.app)
    res = client.get("/")
    assert res.status_code == 200
    assert "text/html" in res.headers["content-type"]
    html = res.text
    assert "Demo Ringkasan Jadwal Harian" in html
    assert 'aria-live="polite"' in html
    assert "speechSynthesis" in html
    assert TEST_INTERNAL_KEY not in html
    assert "X-Internal-Key" not in html
    assert "INTERNAL_API_KEY" not in html


def test_demo_proxy_forwards_with_server_side_internal_key(monkeypatch: pytest.MonkeyPatch):
    captured: dict = {}

    class FakeAsyncClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def post(self, url, json, headers):
            captured["url"] = url
            captured["json"] = json
            captured["headers"] = headers
            return SimpleNamespace(
                status_code=200,
                json=lambda: {
                    "tanggal": "2026-12-06",
                    "ringkasan": "Jadwal tanggal 6 Desember 2026 memiliki 1 sesi. Pukul 09.00, Gitar di Senja, 3 murid, 0 tidak hadir, 2 menunggu persetujuan.",
                    "sumber": "template",
                },
            )

    monkeypatch.setattr("demo_server.httpx.AsyncClient", FakeAsyncClient)
    client = TestClient(demo_server.app)
    res = client.post(
        "/api/schedule-summary",
        json={
            "tanggal": "2026-12-06",
            "sesi": [
                {
                    "id": "S-01",
                    "jam": "09:00",
                    "alat": "Gitar",
                    "ruang": "Senja",
                    "jumlah_murid": 3,
                    "tidak_hadir": 0,
                    "menunggu_acc": 2,
                }
            ],
        },
    )
    assert res.status_code == 200
    assert captured["url"] == "http://127.0.0.1:8000/ai/schedule-summary"
    assert captured["headers"] == {"X-Internal-Key": TEST_INTERNAL_KEY}
    assert res.json()["sumber"] == "template"


def test_demo_proxy_returns_friendly_error_when_upstream_unavailable(monkeypatch: pytest.MonkeyPatch):
    class FailingAsyncClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def post(self, url, json, headers):
            raise httpx.ConnectError("connection refused")

    monkeypatch.setattr("demo_server.httpx.AsyncClient", FailingAsyncClient)
    client = TestClient(demo_server.app)
    res = client.post(
        "/api/schedule-summary",
        json={"tanggal": "2026-12-06", "sesi": []},
    )
    assert res.status_code == 503
    body = res.json()
    assert TEST_INTERNAL_KEY not in body["detail"]
    assert "connection refused" not in body["detail"]
    assert "Tidak dapat terhubung" in body["detail"]


def test_demo_proxy_hides_missing_internal_key_details(monkeypatch: pytest.MonkeyPatch, tmp_path: Path):
    monkeypatch.delenv("INTERNAL_API_KEY", raising=False)
    empty_env = tmp_path / ".env"
    empty_env.write_text("", encoding="utf-8")
    monkeypatch.setattr("demo_server.ENV_PATH", empty_env)

    client = TestClient(demo_server.app)
    res = client.post(
        "/api/schedule-summary",
        json={"tanggal": "2026-12-06", "sesi": []},
    )
    assert res.status_code == 503
    detail = res.json()["detail"]
    assert "INTERNAL_API_KEY" not in detail
    assert ".env" not in detail
