"""Skema Pydantic v2 khusus modul klasifikasi intent WhatsApp ML."""

from __future__ import annotations

from pydantic import BaseModel, Field, field_validator


class IntentRequest(BaseModel):
    """Payload permintaan klasifikasi intent pesan WhatsApp."""

    text: str = Field(
        ...,
        max_length=1000,
        description="Teks pesan WhatsApp masuk yang akan diklasifikasikan.",
    )

    @field_validator("text")
    @classmethod
    def validate_non_empty_text(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Teks pesan tidak boleh kosong atau hanya spasi.")
        return stripped


class IntentResponse(BaseModel):
    """Payload hasil klasifikasi intent beserta sinyal out-of-domain."""

    text: str
    cleaned_text: str
    intent: str
    predicted_label_raw: str | None
    model_name: str
    confidence: float
    domain_similarity: float
    in_vocab_ratio: float
    is_out_of_domain: bool
    needs_manual_review: bool
    suggested_action: str
    ood_reasons: list[str]
    message: str
    probabilities: dict[str, float]


class IntentHealthResponse(BaseModel):
    """Status kesiapan modul ML Intent."""

    status: str
    model_loaded: bool
    selected_model: str | None
    service_version: str
