"""FastAPI APIRouter terpisah untuk endpoint klasifikasi intent WhatsApp ML."""

from __future__ import annotations

import hmac
import os
import threading
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.intent_schemas import IntentHealthResponse, IntentRequest, IntentResponse
from app.ml_intent import IntentService

INTENT_SERVICE_VERSION = "1.0.0"

intent_router = APIRouter(tags=["ml-intent"])

_service_lock = threading.Lock()
_intent_service: IntentService | None = None


def preload_intent_service() -> IntentService:
    """Memuat singleton IntentService secara thread-safe (eager maupun lazy)."""
    global _intent_service
    if _intent_service is not None and _intent_service.is_loaded:
        return _intent_service

    with _service_lock:
        if _intent_service is None or not _intent_service.is_loaded:
            service = IntentService()
            service.load()
            _intent_service = service
        return _intent_service


def reset_intent_service_cache() -> None:
    """Mengosongkan singleton IntentService untuk keperluan pengujian."""
    global _intent_service
    with _service_lock:
        _intent_service = None


def get_intent_service() -> IntentService:
    """Dependency FastAPI yang otomatis memuat model bila belum di-preload."""
    try:
        return preload_intent_service()
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Model intent belum tersedia.",
        ) from exc


def verify_optional_bearer_token(
    authorization: str | None = Header(default=None, alias="Authorization"),
) -> None:
    """Validasi opsional Bearer token agar selaras dengan backend AI_SERVICE_TOKEN.

    Jika variabel env `AI_SERVICE_TOKEN` kosong/tidak diset, endpoint tetap terbuka
    untuk pengujian lokal. Jika diset, header `Authorization: Bearer <token>` wajib cocok.
    """
    expected = os.getenv("AI_SERVICE_TOKEN", "").strip()
    if not expected:
        return

    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token otorisasi tidak valid.",
        )

    supplied = authorization[7:].strip()
    if not hmac.compare_digest(supplied.encode("utf-8"), expected.encode("utf-8")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token otorisasi tidak valid.",
        )


@intent_router.get("/intent/health", response_model=IntentHealthResponse)
def intent_health(
    service: IntentService = Depends(get_intent_service),
) -> IntentHealthResponse:
    """Memeriksa status kesiapan model klasifikasi intent."""
    return IntentHealthResponse(
        status="ok",
        model_loaded=service.is_loaded,
        selected_model=service.selected_model_name,
        service_version=INTENT_SERVICE_VERSION,
    )


@intent_router.get(
    "/model/metrics",
    dependencies=[Depends(verify_optional_bearer_token)],
)
def get_model_metrics(
    service: IntentService = Depends(get_intent_service),
) -> dict[str, Any]:
    """Mengembalikan ringkasan metrik evaluasi model ML Intent terbaru."""
    if not service.metrics:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File metrik evaluasi model tidak ditemukan.",
        )
    return service.metrics


@intent_router.post(
    "/predict/intent",
    response_model=IntentResponse,
    dependencies=[Depends(verify_optional_bearer_token)],
)
def predict_intent(
    payload: IntentRequest,
    service: IntentService = Depends(get_intent_service),
) -> IntentResponse:
    """Mengklasifikasikan intent pesan WhatsApp masuk beserta deteksi OOD."""
    return service.predict(payload.text)
