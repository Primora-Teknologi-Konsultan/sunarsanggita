from datetime import date
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

from app.config import get_settings

DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_PATTERN = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
CONTROL_CHAR_PATTERN = re.compile(r"[\x00-\x1f\x7f]")
SESSION_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


class ScheduleSessionIn(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    id: str = Field(..., min_length=1, max_length=64)
    jam: str = Field(..., min_length=5, max_length=5)
    alat: str = Field(..., min_length=1, max_length=50)
    ruang: str = Field(..., min_length=1, max_length=50)
    jumlah_murid: StrictInt = Field(..., ge=0, le=1000)
    tidak_hadir: StrictInt = Field(..., ge=0, le=1000)
    menunggu_acc: StrictInt = Field(..., ge=0, le=1000)

    @field_validator("id")
    @classmethod
    def validate_session_id(cls, value: str) -> str:
        if not SESSION_ID_PATTERN.match(value):
            raise ValueError("Invalid session id")
        return value

    @field_validator("alat", "ruang")
    @classmethod
    def reject_control_chars(cls, value: str) -> str:
        if CONTROL_CHAR_PATTERN.search(value):
            raise ValueError("Invalid characters")
        return value

    @field_validator("jam")
    @classmethod
    def validate_time(cls, value: str) -> str:
        if not TIME_PATTERN.match(value):
            raise ValueError("Invalid time format")
        return value

    @model_validator(mode="after")
    def validate_counts_and_allowlists(self) -> "ScheduleSessionIn":
        if self.tidak_hadir > self.jumlah_murid:
            raise ValueError("Invalid attendance count")
        settings = get_settings()
        if self.alat not in settings.allowed_instruments:
            raise ValueError("Unsupported instrument")
        if self.ruang not in settings.allowed_rooms:
            raise ValueError("Unsupported room")
        return self


class ScheduleSummaryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    tanggal: str = Field(..., min_length=10, max_length=10)
    sesi: list[ScheduleSessionIn] = Field(..., max_length=30)

    @field_validator("tanggal")
    @classmethod
    def validate_date(cls, value: str) -> str:
        if not DATE_PATTERN.match(value):
            raise ValueError("Invalid date format")
        try:
            date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError("Invalid calendar date") from exc
        return value

    @model_validator(mode="after")
    def validate_unique_session_ids(self) -> "ScheduleSummaryRequest":
        seen_ids: set[str] = set()
        for session in self.sesi:
            if session.id in seen_ids:
                raise ValueError("Duplicate session id")
            seen_ids.add(session.id)
        return self


class ScheduleSummaryResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tanggal: str
    ringkasan: str
    sumber: Literal["template", "ai"]


class AISessionSentence(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    kalimat: str


class AISummaryStructured(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pembuka: str
    sesi: list[AISessionSentence]
