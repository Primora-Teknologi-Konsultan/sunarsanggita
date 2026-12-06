"""Entrypoint aplikasi FastAPI untuk ai-service Sunar Sanggita."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from app.llm_summary import generate_schedule_summary
from app.ml_intent import IntentService
from app.schemas import (
    IntentRequest,
    IntentResponse,
    ScheduleSummaryRequest,
    ScheduleSummaryResponse,
)

SERVICE_VERSION = "1.0.0"


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Memuat artefak model intent saat startup aplikasi."""
    service = IntentService()
    service.load()
    app.state.intent_service = service
    yield


app = FastAPI(
    title="Sunar Sanggita AI Service",
    version=SERVICE_VERSION,
    description=(
        "Microservice klasifikasi intent pesan WhatsApp dengan deteksi OOD "
        "dan ringkasan jadwal ramah screen reader."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _get_intent_service(request: Request) -> IntentService:
    service: IntentService | None = getattr(request.app.state, "intent_service", None)
    if service is None or not service.is_loaded:
        raise HTTPException(
            status_code=503,
            detail="Model intent belum tersedia.",
        )
    return service


@app.get("/health")
def health_check(request: Request) -> dict[str, Any]:
    """Endpoint health check kesiapan service dan model."""
    service: IntentService | None = getattr(request.app.state, "intent_service", None)
    loaded = bool(service and service.is_loaded)
    return {
        "status": "ok",
        "model_loaded": loaded,
        "selected_model": service.selected_model_name if service else None,
        "service_version": SERVICE_VERSION,
    }


@app.get("/model/metrics")
def get_model_metrics(request: Request) -> dict[str, Any]:
    """Mengembalikan ringkasan metrik evaluasi model terbaru."""
    service = _get_intent_service(request)
    if not service.metrics:
        raise HTTPException(
            status_code=404,
            detail="File metrik evaluasi model tidak ditemukan.",
        )
    return service.metrics


@app.post("/predict/intent", response_model=IntentResponse)
def predict_intent(payload: IntentRequest, request: Request) -> IntentResponse:
    """Mengklasifikasikan intent pesan WhatsApp masuk beserta deteksi OOD."""
    service = _get_intent_service(request)
    return service.predict(payload.text)


@app.post("/ai/schedule-summary", response_model=ScheduleSummaryResponse)
def summarize_schedule(payload: ScheduleSummaryRequest) -> ScheduleSummaryResponse:
    """Merangkum jadwal harian pengajar menjadi teks polos ramah screen reader."""
    return generate_schedule_summary(payload)
