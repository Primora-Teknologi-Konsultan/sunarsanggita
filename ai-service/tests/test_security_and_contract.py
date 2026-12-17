from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest

from app.main import create_app, schedule_rate_limiter, summary_cache

VALID_KEY = "test-internal-key-for-security-checks-32"


@pytest.fixture(autouse=True)
def clean_env_and_state(monkeypatch: pytest.MonkeyPatch):
    summary_cache.clear()
    schedule_rate_limiter.clear()
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("INTERNAL_API_KEY", VALID_KEY)
    monkeypatch.delenv("ENABLE_DOCS", raising=False)
    monkeypatch.delenv("CORS_ALLOWED_ORIGINS", raising=False)
    monkeypatch.delenv("MAX_BODY_BYTES", raising=False)
    monkeypatch.delenv("RATE_LIMIT_PER_MINUTE", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    yield
    summary_cache.clear()
    schedule_rate_limiter.clear()


def _schedule_payload(session_id: str = "S-01") -> dict:
    return {
        "tanggal": "2026-12-06",
        "sesi": [
            {
                "id": session_id,
                "jam": "15:00",
                "alat": "Piano",
                "ruang": "Neon",
                "jumlah_murid": 4,
                "tidak_hadir": 1,
                "menunggu_acc": 0,
            }
        ],
    }


def test_protected_routes_auth_and_non_ascii_header():
    test_app = create_app()
    with TestClient(test_app) as client:
        for method, path, body in (
            ("POST", "/ai/schedule-summary", _schedule_payload()),
            ("POST", "/predict/intent", {"text": "Pak, les jam berapa?"}),
            ("GET", "/model/metrics", None),
            ("GET", "/intent/health", None),
        ):
            res_no_key = client.request(method, path, json=body)
            assert res_no_key.status_code == 401

            res_wrong_key = client.request(
                method,
                path,
                json=body,
                headers={"X-Internal-Key": "wrong-key"},
            )
            assert res_wrong_key.status_code == 401

            res_ok = client.request(
                method,
                path,
                json=body,
                headers={"X-Internal-Key": VALID_KEY},
            )
            assert res_ok.status_code == 200

        # Non-ASCII header value must return 401 cleanly, never 500.
        res_non_ascii = client.request(
            "POST",
            "/ai/schedule-summary",
            json=_schedule_payload(),
            headers=[(b"x-internal-key", "kunci-salah-\xe9".encode("latin-1"))],
        )
        assert res_non_ascii.status_code == 401


def test_missing_internal_key_returns_503(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.delenv("INTERNAL_API_KEY", raising=False)
    test_app = create_app()
    with TestClient(test_app) as client:
        res = client.post(
            "/ai/schedule-summary",
            json=_schedule_payload(),
            headers={"X-Internal-Key": VALID_KEY},
        )
        assert res.status_code == 503


def test_health_is_public_and_minimal():
    test_app = create_app()
    with TestClient(test_app) as client:
        res = client.get("/health")
        assert res.status_code == 200
        assert res.json() == {"status": "ok"}


def test_docs_disabled_by_default_and_enabled_in_dev(monkeypatch: pytest.MonkeyPatch):
    default_app = create_app()
    with TestClient(default_app) as client:
        assert client.get("/docs").status_code == 404
        assert client.get("/redoc").status_code == 404
        assert client.get("/openapi.json").status_code == 404

    monkeypatch.setenv("ENABLE_DOCS", "true")
    dev_docs_app = create_app()
    with TestClient(dev_docs_app) as client:
        assert client.get("/docs").status_code == 200
        assert client.get("/openapi.json").status_code == 200

    monkeypatch.setenv("APP_ENV", "production")
    with pytest.raises(ValueError, match="production"):
        create_app()


def test_cors_rejects_wildcard_and_blocks_foreign_origin(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("CORS_ALLOWED_ORIGINS", "*")
    with pytest.raises(ValueError, match="Wildcard"):
        create_app()

    monkeypatch.setenv("CORS_ALLOWED_ORIGINS", "https://app.sunarsanggita.test")
    cors_app = create_app()
    with TestClient(cors_app) as client:
        res_foreign = client.get(
            "/health",
            headers={"Origin": "https://evil.example"},
        )
        assert "access-control-allow-origin" not in res_foreign.headers

        res_allowed = client.get(
            "/health",
            headers={"Origin": "https://app.sunarsanggita.test"},
        )
        assert res_allowed.headers.get("access-control-allow-origin") == "https://app.sunarsanggita.test"


def test_body_size_limit_and_auth_precedence(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("MAX_BODY_BYTES", "128")
    test_app = create_app()
    oversized_body = '{"tanggal":"2026-12-06","sesi":[],"pad":"' + ("a" * 300) + '"}'

    with TestClient(test_app) as client:
        res_unauth = client.post(
            "/ai/schedule-summary",
            content=oversized_body.encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        assert res_unauth.status_code == 401

        res_too_large = client.post(
            "/ai/schedule-summary",
            content=oversized_body.encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Internal-Key": VALID_KEY,
                "Content-Length": "10",
            },
        )
        assert res_too_large.status_code == 413


def test_privacy_rejects_pii_without_echo_and_bad_session_id():
    test_app = create_app()
    with TestClient(test_app) as client:
        pii_payload = _schedule_payload()
        pii_payload["sesi"][0]["alamat"] = "Jl. Rahasia No. 99"
        pii_payload["sesi"][0]["nama_murid"] = "Budi Rahasia"
        res_pii = client.post(
            "/ai/schedule-summary",
            json=pii_payload,
            headers={"X-Internal-Key": VALID_KEY},
        )
        assert res_pii.status_code == 422
        assert "Jl. Rahasia" not in res_pii.text
        assert "Budi Rahasia" not in res_pii.text

        bad_id_payload = _schedule_payload(session_id="S 01 Budi")
        res_bad_id = client.post(
            "/ai/schedule-summary",
            json=bad_id_payload,
            headers={"X-Internal-Key": VALID_KEY},
        )
        assert res_bad_id.status_code == 422


def test_rate_limit_and_health_exempt(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "2")
    test_app = create_app()
    with TestClient(test_app) as client:
        for _ in range(2):
            res = client.post(
                "/ai/schedule-summary",
                json=_schedule_payload(),
                headers={"X-Internal-Key": VALID_KEY},
            )
            assert res.status_code == 200

        res_limited = client.post(
            "/ai/schedule-summary",
            json=_schedule_payload(),
            headers={"X-Internal-Key": VALID_KEY},
        )
        assert res_limited.status_code == 429
        assert "Retry-After" in res_limited.headers

        res_health = client.get("/health")
        assert res_health.status_code == 200


def test_openai_failure_falls_back_to_template(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-dummy-test-value")
    test_app = create_app()

    class FailingClient:
        async def generate(self, request, settings):
            raise RuntimeError("OpenAI timeout")

    from app.main import get_model_client

    test_app.dependency_overrides[get_model_client] = lambda: FailingClient()
    with TestClient(test_app) as client:
        res = client.post(
            "/ai/schedule-summary",
            json=_schedule_payload(),
            headers={"X-Internal-Key": VALID_KEY},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["sumber"] == "template"
        assert "15.00" in data["ringkasan"]


def test_production_rejects_empty_or_short_internal_key(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("INTERNAL_API_KEY", "")
    with pytest.raises(ValueError, match="INTERNAL_API_KEY"):
        create_app()

    monkeypatch.setenv("INTERNAL_API_KEY", "terlalu-pendek")
    with pytest.raises(ValueError, match="INTERNAL_API_KEY"):
        create_app()


def test_predict_intent_response_matches_backend_fields():
    test_app = create_app()
    with TestClient(test_app) as client:
        res = client.post(
            "/predict/intent",
            json={"text": "Pak, les Nanda minggu ini jam berapa ya?"},
            headers={"X-Internal-Key": VALID_KEY},
        )
        assert res.status_code == 200
        data = res.json()
        assert isinstance(data.get("intent"), str) and data["intent"]
        assert isinstance(data.get("model_name"), str) and data["model_name"]
