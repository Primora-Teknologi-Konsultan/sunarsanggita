"""Automated tests untuk endpoint FastAPI ai-service Sunar Sanggita."""

from __future__ import annotations

import re

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.ml_intent import IntentService


def test_health_endpoint():
    with TestClient(app) as client:
        response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["model_loaded"] is True
    assert data["selected_model"] == "calibrated_svc_word_c1.0"
    assert data["service_version"] == "1.0.0"


def test_model_metrics_endpoint():
    with TestClient(app) as client:
        response = client.get("/model/metrics")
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
    with TestClient(app) as client:
        response = client.post("/predict/intent", json={"text": text})
    assert response.status_code == 200
    data = response.json()
    assert data["intent"] == expected_intent
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["suggested_action"] == expected_action
    assert data["is_out_of_domain"] is False
    assert data["confidence"] >= 0.35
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
    with TestClient(app) as client:
        response = client.post("/predict/intent", json={"text": ood_text})
    assert response.status_code == 200
    data = response.json()
    assert data["intent"] == "out_of_domain"
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["is_out_of_domain"] is True
    assert data["needs_manual_review"] is True
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["suggested_action"] == "route_to_admin"
    assert len(data["ood_reasons"]) >= 1


def test_predict_intent_borderline_trap():
    trap_text = "Kak, hari ini Fajar beli ketoprak ya"
    with TestClient(app) as client:
        response = client.post("/predict/intent", json={"text": trap_text})
    assert response.status_code == 200
    data = response.json()
    assert data["needs_manual_review"] is True
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["suggested_action"] == "route_to_admin"
    assert data["is_out_of_domain"] is True or data["confidence"] < 0.65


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
    with TestClient(app) as client:
        response = client.post("/predict/intent", json=payload)
    assert response.status_code == 422


def test_schedule_summary_populated_and_empty():
    populated_payload = {
        "teacher_name": "Pak Budi",
        "date": "2026-12-06",
        "schedules": [
            {
                "starts_at": "2026-12-06T09:00:00+08:00",
                "ends_at": "2026-12-06T10:00:00+08:00",
                "student_name": "Rizky",
                "instrument": "Piano",
                "location_type": "studio",
                "studio_name": "Neon",
            },
            {
                "time": "14:00 - 15:00",
                "student_name": "Sekar",
                "instrument": "Biola",
                "location_type": "VISIT",
                "visit_address": "Jl. Melati No. 12, Denpasar",
                "visit_notes": "Gerbang hitam dekat taman",
            },
        ],
    }
    empty_payload = {
        "teacher_name": "Pak Budi",
        "date": "2026-12-07",
        "schedules": [],
    }

    with TestClient(app) as client:
        res_pop = client.post("/ai/schedule-summary", json=populated_payload)
        res_emp = client.post("/ai/schedule-summary", json=empty_payload)

    assert res_pop.status_code == 200
    pop_data = res_pop.json()
    assert pop_data["source"] == "TEMPLATE"
    assert pop_data["total_sessions"] == 2
    assert pop_data["screen_reader_friendly"] is True
    for bad_char in ("*", "#", "_", "`"):
        assert bad_char not in pop_data["summary"]
    assert "Pak Budi" in pop_data["summary"]
    assert "Piano" in pop_data["summary"]
    assert "Gerbang hitam dekat taman" in pop_data["summary"]

    assert res_emp.status_code == 200
    emp_data = res_emp.json()
    assert emp_data["source"] == "TEMPLATE"
    assert emp_data["total_sessions"] == 0
    assert emp_data["screen_reader_friendly"] is True
    for bad_char in ("*", "#", "_", "`"):
        assert bad_char not in emp_data["summary"]
    assert "tidak memiliki jadwal mengajar" in emp_data["summary"]


@pytest.mark.parametrize("edge_text", ["Halo kak!!!", "👍👍", "???"])
def test_predict_intent_empty_after_cleaning(edge_text: str):
    with TestClient(app) as client:
        response = client.post("/predict/intent", json={"text": edge_text})
    assert response.status_code == 200
    data = response.json()
    assert data["cleaned_text"] == ""
    assert data["intent"] == "out_of_domain"
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["is_out_of_domain"] is True
    assert data["needs_manual_review"] is True
    assert data["model_name"] == "calibrated_svc_word_c1.0"
    assert data["suggested_action"] == "route_to_admin"


def test_intent_service_blank_or_invalid_env(monkeypatch):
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


def test_schedule_summary_iso_utc_timestamps(monkeypatch):
    monkeypatch.setenv("TIMEZONE_OFFSET_HOURS", "8")
    payload = {
        "teacher_name": "Pak Budi",
        "date": "2026-12-06",
        "schedules": [
            {
                "starts_at": "2026-12-06T02:00:00.000Z",
                "ends_at": "2026-12-06T03:00:00.000Z",
                "student_name": "Rizky",
                "instrument": "Piano",
                "location_type": "STUDIO",
                "studio_name": "Neon",
            }
        ],
    }

    with TestClient(app) as client:
        response = client.post("/ai/schedule-summary", json=payload)

    assert response.status_code == 200
    data = response.json()
    assert "pukul 10.00 sampai 11.00" in data["summary"]
    assert "Z" not in data["summary"]
    assert not re.search(r"T\d{2}:\d{2}", data["summary"])
