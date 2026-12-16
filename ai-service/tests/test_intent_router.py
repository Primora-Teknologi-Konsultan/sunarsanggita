"""Automated tests untuk router dan modul ML Intent Classification."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

from app.intent_router import intent_router, reset_intent_service_cache
from app.ml_intent import IntentService
from app.preprocessing import clean_text
from app.schemas import ScheduleSessionIn, ScheduleSummaryRequest
from app.template_summary import build_template_summary

TEST_INTERNAL_KEY = "test-internal-key-intent"


def _auth_headers(key: str = TEST_INTERNAL_KEY) -> dict[str, str]:
    return {"X-Internal-Key": key}


def _create_intent_test_app() -> FastAPI:
    mini_app = FastAPI()
    mini_app.include_router(intent_router)
    return mini_app


@pytest.fixture(autouse=True)
def reset_intent_state(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("INTERNAL_API_KEY", TEST_INTERNAL_KEY)
    monkeypatch.delenv("INTENT_CONFIDENCE_THRESHOLD", raising=False)
    monkeypatch.delenv("INTENT_REVIEW_THRESHOLD", raising=False)
    reset_intent_service_cache()
    yield
    reset_intent_service_cache()


def test_intent_health_endpoint():
    app = _create_intent_test_app()
    with TestClient(app) as client:
        response = client.get("/intent/health", headers=_auth_headers())
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["model_loaded"] is True
    assert data["selected_model"] == "calibrated_svc_word_c1.0"
    assert data["service_version"] == "1.0.0"


def test_model_metrics_endpoint():
    app = _create_intent_test_app()
    with TestClient(app) as client:
        response = client.get("/model/metrics", headers=_auth_headers())
    assert response.status_code == 200
    data = response.json()
    assert data["selected_model"] == "calibrated_svc_word_c1.0"
    assert "calibrated_svc_word_c1.0" in data["model_comparison"]
    assert data["thresholds"]["confidence_threshold"] == pytest.approx(0.35)


@pytest.mark.parametrize(
    ("text", "expected_intent", "expected_action"),
    [
        (
            "Pagi kak, hari ini Fajar izin tidak les dulu karena sakit",
            "izin_batal",
            "update_attendance_absent",
        ),
        (
            "Pak, les Jaya hari Sabtu bisa dipindah ke jam 16.00?",
            "jadwal_ulang",
            "request_reschedule",
        ),
        (
            "Selamat sore kak, saya mau daftarkan anak saya les piano, masih ada jadwal kosong?",
            "daftar",
            "start_registration_flow",
        ),
        (
            "Pak, les Nanda minggu ini jam berapa ya?",
            "tanya_jadwal",
            "reply_schedule_info",
        ),
    ],
)
def test_predict_intent_in_domain(
    text: str,
    expected_intent: str,
    expected_action: str,
):
    app = _create_intent_test_app()
    with TestClient(app) as client:
        response = client.post("/predict/intent", json={"text": text}, headers=_auth_headers())
    assert response.status_code == 200
    data = response.json()
    assert data["intent"] == expected_intent
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["suggested_action"] == expected_action
    assert data["is_out_of_domain"] is False
    assert data["needs_manual_review"] is False
    assert data["confidence"] >= 0.65
    assert isinstance(data["probabilities"], dict)


@pytest.mark.parametrize(
    "ood_text",
    [
        "Halo mas, saya mau pesan nasi goreng spesial 2 porsi diantar ke rumah ya",
        "Hari ini di Denpasar hujan deras atau cerah ya?",
        "Mas tolong cek transfer rekening BCA saya tadi malam kok belum masuk ke saldo",
        "Token listrik PLN 100 ribu saya gagal diinput ke meteran, muncul tulisan periksa",
        "Tiket bioskop film malam ini jam 19.30 masih ada kursi kosong?",
    ],
)
def test_predict_intent_out_of_domain(ood_text: str):
    app = _create_intent_test_app()
    with TestClient(app) as client:
        response = client.post("/predict/intent", json={"text": ood_text}, headers=_auth_headers())
    assert response.status_code == 200
    data = response.json()
    assert data["intent"] == "out_of_domain"
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["is_out_of_domain"] is True
    assert data["needs_manual_review"] is True
    assert data["suggested_action"] == "route_to_admin"
    assert len(data["ood_reasons"]) >= 1


def test_predict_intent_borderline_trap():
    trap_text = "Kak, hari ini Fajar beli ketoprak ya"
    app = _create_intent_test_app()
    with TestClient(app) as client:
        response = client.post("/predict/intent", json={"text": trap_text}, headers=_auth_headers())
    assert response.status_code == 200
    data = response.json()
    assert data["needs_manual_review"] is True
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["suggested_action"] == "route_to_admin"
    assert data["is_out_of_domain"] is True or data["confidence"] < 0.65


@pytest.mark.parametrize("edge_text", ["Halo kak!!!", "👍👍", "???"])
def test_predict_intent_empty_after_cleaning(edge_text: str):
    app = _create_intent_test_app()
    with TestClient(app) as client:
        response = client.post("/predict/intent", json={"text": edge_text}, headers=_auth_headers())
    assert response.status_code == 200
    data = response.json()
    assert data["cleaned_text"] == ""
    assert data["intent"] == "out_of_domain"
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["is_out_of_domain"] is True
    assert data["needs_manual_review"] is True
    assert data["suggested_action"] == "route_to_admin"


@pytest.mark.parametrize(
    "payload",
    [
        {"text": ""},
        {"text": "   "},
        {},
        {"text": "a" * 1001},
    ],
)
def test_predict_intent_invalid_inputs(payload: dict):
    app = _create_intent_test_app()
    with TestClient(app) as client:
        response = client.post("/predict/intent", json=payload, headers=_auth_headers())
    assert response.status_code == 422


def test_clean_text_whatsapp_preprocessing():
    cleaned = clean_text("Halo kak, sy blm bs dtg krn gak enak badan jam 4 atau 19:30 ya!")
    assert "halo" not in cleaned.split()
    assert "kak" not in cleaned.split()
    assert "ya" not in cleaned.split()
    assert "saya" in cleaned
    assert "belum" in cleaned
    assert "bisa" in cleaned
    assert "tidak" in cleaned
    assert "0400" in cleaned
    assert "1930" in cleaned

    neg = clean_text("Jangan dibatalkan dulu, bukan hari ini")
    assert "jangan" in neg.split()
    assert "bukan" in neg.split()


def test_intent_service_blank_or_invalid_env(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("INTENT_CONFIDENCE_THRESHOLD", "")
    monkeypatch.setenv("INTENT_REVIEW_THRESHOLD", "  ")
    service_blank = IntentService()
    service_blank.load()
    assert service_blank.is_loaded is True
    assert service_blank.artifact.confidence_threshold == pytest.approx(0.35)
    assert service_blank.review_threshold == pytest.approx(0.65)

    monkeypatch.setenv("INTENT_CONFIDENCE_THRESHOLD", "bukan_angka")
    monkeypatch.setenv("INTENT_REVIEW_THRESHOLD", "1.5")
    service_invalid = IntentService()
    service_invalid.load()
    assert service_invalid.is_loaded is True
    assert service_invalid.artifact.confidence_threshold == pytest.approx(0.35)
    assert service_invalid.review_threshold == pytest.approx(0.65)


def test_internal_key_protection(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("INTERNAL_API_KEY", "rahasia-backend-ai")
    app = _create_intent_test_app()
    with TestClient(app) as client:
        unauth = client.post("/predict/intent", json={"text": "Pak, les Nanda jam berapa?"})
        wrong = client.post(
            "/predict/intent",
            headers={"X-Internal-Key": "salah"},
            json={"text": "Pak, les Nanda jam berapa?"},
        )
        ok = client.post(
            "/predict/intent",
            headers={"X-Internal-Key": "rahasia-backend-ai"},
            json={"text": "Pak, les Nanda jam berapa?"},
        )
    assert unauth.status_code == 401
    assert wrong.status_code == 401
    assert ok.status_code == 200
    assert ok.json()["intent"] == "tanya_jadwal"


def test_predict_intent_returns_503_when_internal_key_not_configured(
    monkeypatch: pytest.MonkeyPatch,
):
    monkeypatch.delenv("INTERNAL_API_KEY", raising=False)
    app = _create_intent_test_app()
    with TestClient(app) as client:
        response = client.post(
            "/predict/intent",
            headers=_auth_headers(),
            json={"text": "Pak, les Nanda jam berapa?"},
        )
    assert response.status_code == 503


def test_rofiq_template_summary_wita_coexistence():
    # Simulasi konversi timestamp UTC Prisma ke jam lokal WITA (+08:00) untuk modul Rofiq.
    wita_tz = timezone(timedelta(hours=8))
    utc_dt = datetime(2026, 12, 6, 1, 0, tzinfo=timezone.utc)
    wita_dt = utc_dt.astimezone(wita_tz)

    req = ScheduleSummaryRequest(
        tanggal=wita_dt.strftime("%Y-%m-%d"),
        sesi=[
            ScheduleSessionIn(
                id="S-WITA-1",
                jam=wita_dt.strftime("%H:%M"),
                alat="Piano",
                ruang="Neon",
                jumlah_murid=2,
                tidak_hadir=0,
                menunggu_acc=1,
            )
        ],
    )
    summary = build_template_summary(req)
    assert "09.00" in summary
    assert "Piano" in summary
    assert "Neon" in summary
