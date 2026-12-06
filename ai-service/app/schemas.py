"""Skema Pydantic v2 untuk kontrak API ai-service Sunar Sanggita."""

from __future__ import annotations

from typing import Literal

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


class ScheduleItem(BaseModel):
    """Satu sesi jadwal mengajar untuk dirangkum menjadi teks ramah screen reader."""

    starts_at: str | None = Field(
        default=None,
        description="Waktu mulai sesi (ISO 8601 atau format jam seperti 09:00).",
    )
    ends_at: str | None = Field(
        default=None,
        description="Waktu selesai sesi (ISO 8601 atau format jam seperti 10:00).",
    )
    time: str | None = Field(
        default=None,
        description="Rentang waktu ringkas opsional, mis. '09:00 - 10:00'.",
    )
    student_name: str | None = Field(
        default=None,
        description="Nama siswa atau peserta sesi.",
    )
    student_count: int | None = Field(
        default=None,
        ge=0,
        description="Jumlah siswa terdaftar pada sesi.",
    )
    instrument: str | None = Field(
        default=None,
        description="Nama instrumen musik.",
    )
    location_type: str = Field(
        default="STUDIO",
        description="Jenis lokasi sesi: STUDIO atau VISIT (case-insensitive).",
    )
    studio_name: str | None = Field(
        default=None,
        description="Nama studio fisik jika location_type adalah STUDIO.",
    )
    visit_address: str | None = Field(
        default=None,
        description="Alamat kunjungan jika location_type adalah VISIT.",
    )
    visit_notes: str | None = Field(
        default=None,
        description="Catatan lokasi kunjungan opsional jika location_type adalah VISIT.",
    )
    status: str = Field(
        default="DIBUKA",
        description="Status slot jadwal.",
    )

    @field_validator("location_type")
    @classmethod
    def normalize_location_type(cls, value: str) -> str:
        normalized = value.strip().upper()
        if normalized not in {"STUDIO", "VISIT"}:
            raise ValueError("location_type harus berupa STUDIO atau VISIT.")
        return normalized


class ScheduleSummaryRequest(BaseModel):
    """Payload permintaan ringkasan jadwal harian pengajar."""

    teacher_name: str = Field(..., min_length=1, max_length=120)
    date: str = Field(..., min_length=1, max_length=40)
    schedules: list[ScheduleItem] = Field(default_factory=list)

    @field_validator("teacher_name", "date")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field tidak boleh kosong atau hanya spasi.")
        return stripped


class ScheduleSummaryResponse(BaseModel):
    """Payload hasil ringkasan jadwal harian yang ramah screen reader."""

    summary: str
    source: Literal["TEMPLATE", "OPENAI", "GEMINI"]
    total_sessions: int
    screen_reader_friendly: bool = True
