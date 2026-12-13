"""Layanan inferensi intent pesan WhatsApp menggunakan artefak ML terlatih."""

from __future__ import annotations

import json
import logging
import math
import os
from pathlib import Path
from typing import Any

import joblib
from dotenv import load_dotenv

from app.intent_classifier import IntentClassifierArtifact
from app.intent_schemas import IntentResponse
from app.preprocessing import clean_text

logger = logging.getLogger(__name__)
BASE_DIR = Path(__file__).resolve().parent.parent

ACTION_MAP: dict[str, str] = {
    "izin_batal": "update_attendance_absent",
    "jadwal_ulang": "request_reschedule",
    "tanya_jadwal": "reply_schedule_info",
    "daftar": "start_registration_flow",
    "lainnya": "route_to_admin",
    "out_of_domain": "route_to_admin",
}

INTENT_MESSAGES: dict[str, str] = {
    "izin_batal": "Pesan terdeteksi sebagai izin atau pembatalan les.",
    "jadwal_ulang": "Pesan terdeteksi sebagai permintaan penjadwalan ulang (reschedule).",
    "tanya_jadwal": "Pesan terdeteksi sebagai pertanyaan informasi jadwal.",
    "daftar": "Pesan terdeteksi sebagai minat atau pertanyaan pendaftaran les.",
    "lainnya": "Pesan termasuk kategori lainnya dan perlu ditinjau admin.",
    "out_of_domain": (
        "Pesan berada di luar konteks layanan Sunar Sanggita Music "
        "dan perlu ditinjau admin."
    ),
}


def _resolve_path(env_var: str, default_relative: str) -> Path:
    raw = os.getenv(env_var, "").strip() or default_relative
    path = Path(raw)
    if not path.is_absolute():
        path = BASE_DIR / path
    return path


def _parse_threshold_env(env_var: str, default: float) -> float:
    """Membaca threshold float [0.0, 1.0] dari env dengan fallback aman ke default."""
    raw = os.getenv(env_var)
    if raw is None or not raw.strip():
        return default
    try:
        parsed = float(raw.strip())
    except ValueError:
        logger.warning(
            "Nilai env %s=%r tidak valid; menggunakan default %.2f",
            env_var,
            raw,
            default,
        )
        return default
    if math.isnan(parsed) or not 0.0 <= parsed <= 1.0:
        logger.warning(
            "Nilai env %s=%.4f di luar rentang [0.0, 1.0]; menggunakan default %.2f",
            env_var,
            parsed,
            default,
        )
        return default
    return parsed


class IntentService:
    """Memuat model intent dan menjalankan prediksi dengan pemetaan aksi backend."""

    def __init__(
        self,
        model_path: Path | None = None,
        metrics_path: Path | None = None,
        review_threshold: float = 0.65,
    ) -> None:
        load_dotenv(BASE_DIR / ".env")
        self.model_path = model_path or _resolve_path(
            "MODEL_PATH", "artifacts/intent_model.joblib"
        )
        self.metrics_path = metrics_path or _resolve_path(
            "METRICS_PATH", "artifacts/model_metrics.json"
        )
        self.review_threshold: float = review_threshold
        self.artifact: IntentClassifierArtifact | None = None
        self.metrics: dict[str, Any] = {}

    @property
    def is_loaded(self) -> bool:
        return self.artifact is not None

    @property
    def selected_model_name(self) -> str | None:
        if self.artifact is None:
            return None
        return self.artifact.model_name

    def load(self) -> None:
        """Memuat artefak joblib dan metrik evaluasi dari disk."""
        if not self.model_path.exists():
            raise FileNotFoundError(
                f"Artefak model tidak ditemukan: {self.model_path}"
            )

        artifact: IntentClassifierArtifact = joblib.load(self.model_path)

        artifact.confidence_threshold = _parse_threshold_env(
            "INTENT_CONFIDENCE_THRESHOLD",
            artifact.confidence_threshold,
        )
        self.review_threshold = _parse_threshold_env(
            "INTENT_REVIEW_THRESHOLD",
            self.review_threshold,
        )

        self.artifact = artifact

        if self.metrics_path.exists():
            self.metrics = json.loads(
                self.metrics_path.read_text(encoding="utf-8")
            )
        else:
            self.metrics = {}

    def predict(self, text: str) -> IntentResponse:
        """Memprediksi intent pesan WhatsApp dengan 3 zona keputusan untuk backend."""
        if self.artifact is None:
            raise RuntimeError("Model intent belum dimuat.")

        cleaned = clean_text(text)
        raw = self.artifact.predict_one(text)
        intent = str(raw["intent"])
        confidence = float(raw["confidence"])
        is_ood = bool(raw["is_out_of_domain"])

        if is_ood:
            needs_manual_review = True
            suggested_action = "route_to_admin"
            message = INTENT_MESSAGES["out_of_domain"]
        elif intent == "lainnya":
            needs_manual_review = True
            suggested_action = "route_to_admin"
            message = INTENT_MESSAGES["lainnya"]
        elif confidence < self.review_threshold:
            needs_manual_review = True
            suggested_action = "route_to_admin"
            message = (
                "Keyakinan model masih berada di zona ragu, sehingga prediksi "
                f"intent '{intent}' disarankan untuk verifikasi admin sebelum "
                "aksi otomatis dijalankan."
            )
        else:
            needs_manual_review = False
            suggested_action = ACTION_MAP.get(intent, "route_to_admin")
            message = INTENT_MESSAGES.get(
                intent,
                "Pesan terklasifikasi dengan keyakinan tinggi.",
            )

        return IntentResponse(
            text=text,
            cleaned_text=cleaned,
            intent=intent,
            predicted_label_raw=raw["predicted_label_raw"],
            model_name=self.artifact.model_name,
            confidence=confidence,
            domain_similarity=float(raw["domain_similarity"]),
            in_vocab_ratio=float(raw["in_vocab_ratio"]),
            is_out_of_domain=is_ood,
            needs_manual_review=needs_manual_review,
            suggested_action=suggested_action,
            ood_reasons=list(raw["ood_reasons"]),
            message=message,
            probabilities=dict(raw["probabilities"]),
        )
