"""Modul ringkasan jadwal harian ramah screen reader (porsi integrasi LLM Rofiq)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import os
import re

from app.schemas import ScheduleItem, ScheduleSummaryRequest, ScheduleSummaryResponse

_MARKDOWN_SYMBOLS_PATTERN = re.compile(r"[*#_`]+")
_ISO_TIME_PATTERN = re.compile(r"T(\d{2}):(\d{2})")
_CLOCK_PATTERN = re.compile(r"^(\d{1,2})[.:](\d{2})$")


def _strip_markdown(text: str) -> str:
    """Memastikan output bebas simbol Markdown agar bersih dibaca screen reader."""
    cleaned = _MARKDOWN_SYMBOLS_PATTERN.sub("", text)
    return re.sub(r"\s+", " ", cleaned).strip()


def _get_timezone_offset_hours(default: int = 8) -> int:
    """Membaca offset jam zona waktu dari env `TIMEZONE_OFFSET_HOURS` (default 8 / WITA)."""
    raw = os.getenv("TIMEZONE_OFFSET_HOURS", "").strip()
    if not raw:
        return default
    try:
        offset = int(raw)
    except ValueError:
        return default
    if not -12 <= offset <= 14:
        return default
    return offset


def _format_time_for_speech(value: str | None) -> str:
    """Mengubah jam mentah atau ISO 8601 menjadi format jam manusia (mis. '09.00')."""
    if not value:
        return ""
    raw = value.strip()
    if not raw:
        return ""

    simple_match = _CLOCK_PATTERN.match(raw)
    if simple_match:
        hour = int(simple_match.group(1))
        minute = simple_match.group(2)
        return f"{hour:02d}.{minute}"

    if "-" in raw and "T" not in raw and not re.match(r"^\d{4}-\d{2}-\d{2}", raw):
        parts = [p.strip() for p in raw.split("-") if p.strip()]
        if len(parts) == 2:
            left = _format_time_for_speech(parts[0])
            right = _format_time_for_speech(parts[1])
            return f"{left} sampai {right}"

    if raw.upper().endswith("Z"):
        try:
            dt_utc = datetime.fromisoformat(raw[:-1] + "+00:00")
            target_tz = timezone(timedelta(hours=_get_timezone_offset_hours()))
            return dt_utc.astimezone(target_tz).strftime("%H.%M")
        except ValueError:
            pass

    if "T" in raw or re.match(r"^\d{4}-\d{2}-\d{2}", raw):
        try:
            dt = datetime.fromisoformat(raw)
            return dt.strftime("%H.%M")
        except ValueError:
            iso_match = _ISO_TIME_PATTERN.search(raw)
            if iso_match:
                return f"{iso_match.group(1)}.{iso_match.group(2)}"

    return raw.replace(":", ".")


def _format_time_phrase(item: ScheduleItem) -> str:
    if item.time:
        return f"pukul {_format_time_for_speech(item.time)}"
    start = _format_time_for_speech(item.starts_at)
    end = _format_time_for_speech(item.ends_at)
    if start and end:
        return f"pukul {start} sampai {end}"
    if start:
        return f"pukul {start}"
    return "waktu belum ditentukan"


def _format_location_phrase(item: ScheduleItem) -> str:
    loc_type = (item.location_type or "STUDIO").strip().upper()
    if loc_type == "VISIT":
        if item.visit_address:
            return f"kunjungan ke {item.visit_address.strip()}"
        return "sesi kunjungan"
    if item.studio_name:
        return f"di Studio {item.studio_name.strip()}"
    return "di studio"


def generate_fallback_summary(request: ScheduleSummaryRequest) -> str:
    """Membuat ringkasan teks polos bahasa Indonesia tanpa simbol Markdown."""
    total = len(request.schedules)
    if total == 0:
        return _strip_markdown(
            f"Halo {request.teacher_name}. Pada tanggal {request.date}, "
            "Anda tidak memiliki jadwal mengajar. Selamat beristirahat."
        )

    session_sentences: list[str] = []
    for idx, item in enumerate(request.schedules, start=1):
        time_phrase = _format_time_phrase(item)
        location_phrase = _format_location_phrase(item)

        subject_parts: list[str] = []
        if item.instrument:
            subject_parts.append(f"les {item.instrument.strip()}")
        else:
            subject_parts.append("sesi les")

        if item.student_name:
            subject_parts.append(f"bersama {item.student_name.strip()}")
        elif item.student_count is not None:
            subject_parts.append(f"dengan {item.student_count} siswa")

        subject_phrase = " ".join(subject_parts)
        visit_note_phrase = ""
        if (
            (item.location_type or "STUDIO").strip().upper() == "VISIT"
            and item.visit_notes
            and item.visit_notes.strip()
        ):
            visit_note_phrase = f", catatan lokasi {item.visit_notes.strip()}"

        status_note = ""
        if item.status and item.status.strip().upper() not in {"DIBUKA", "TERJADWAL"}:
            status_note = f", berstatus {item.status.strip().lower()}"

        session_sentences.append(
            f"Sesi {idx}, {time_phrase}, {subject_phrase}, {location_phrase}{visit_note_phrase}{status_note}."
        )

    intro = (
        f"Halo {request.teacher_name}. Ringkasan jadwal mengajar Anda "
        f"pada tanggal {request.date}, terdapat {total} sesi."
    )
    closing = "Pastikan hadir tepat waktu sebelum sesi dimulai."
    return _strip_markdown(" ".join([intro, *session_sentences, closing]))


def generate_schedule_summary(
    request: ScheduleSummaryRequest,
) -> ScheduleSummaryResponse:
    """Menghasilkan ringkasan jadwal harian.

    Catatan integrasi LLM (porsi Rofiq):
    Saat `OPENAI_API_KEY` (dan opsional `LLM_BASE_URL` / `LLM_MODEL`) telah
    dikonfigurasi, pemanggilan API LLM dapat dipasang di blok di bawah ini dengan
    tetap mempertahankan `generate_fallback_summary(request)` sebagai fallback
    ketika API key kosong, timeout, atau gagal, serta tetap melewati `_strip_markdown`
    agar ramah screen reader (NVDA / TalkBack).
    """
    _api_key = os.getenv("OPENAI_API_KEY", "").strip()
    _base_url = os.getenv("LLM_BASE_URL", "").strip()
    _model = os.getenv("LLM_MODEL", "gpt-4o-mini").strip()

    # Placeholder integrasi LLM Rofiq:
    # Saat API LLM aktif, kembalikan source="OPENAI" atau source="GEMINI"
    # agar langsung sesuai dengan enum Prisma `SummarySource` (TEMPLATE / OPENAI / GEMINI).
    # if _api_key:
    #     try:
    #         llm_text = ...  # Panggil LLM API menggunakan _base_url dan _model
    #         llm_source = "GEMINI" if "gemini" in _model.lower() else "OPENAI"
    #         return ScheduleSummaryResponse(
    #             summary=_strip_markdown(llm_text),
    #             source=llm_source,
    #             total_sessions=len(request.schedules),
    #             screen_reader_friendly=True,
    #         )
    #     except Exception:
    #         pass

    _ = (_api_key, _base_url, _model)
    summary_text = generate_fallback_summary(request)
    return ScheduleSummaryResponse(
        summary=summary_text,
        source="TEMPLATE",
        total_sessions=len(request.schedules),
        screen_reader_friendly=True,
    )
