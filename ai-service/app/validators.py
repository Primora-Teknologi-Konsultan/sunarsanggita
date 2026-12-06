from collections import Counter
import re

from app.config import Settings
from app.schemas import AISummaryStructured, ScheduleSessionIn, ScheduleSummaryRequest
from app.template_summary import format_jam_dot, format_tanggal_id, sort_sessions

MARKDOWN_PATTERNS = (
    re.compile(r"[`*_~]"),
    re.compile(r"(?:^|\n)\s{0,3}#+\s"),
    re.compile(r"#"),
    re.compile(r"\[[^\]]+\]\([^)]+\)"),
    re.compile(r"(?:^|\n)\s*[-+]\s+"),
    re.compile(r"(?:^|\n)\s*>\s+"),
    re.compile(r"(?:^|\n)\s*\d+\.\s+"),
)

EMOJI_PATTERN = re.compile(
    "["
    "\U0001F300-\U0001FAFF"
    "\U00002600-\U000027BF"
    "\U0000FE0F"
    "\U0000200D"
    "]"
)

CONTROL_CHAR_PATTERN = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
DOT_TIME_PATTERN = re.compile(r"(?<!\d)(?:[01]?\d|2[0-3])\.[0-5]\d(?!\d)")
COLON_TIME_PATTERN = re.compile(r"(?<!\d)(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)")
INT_PATTERN = re.compile(r"(?<!\d)\d+(?!\d)")
DISALLOWED_CONTENT_PATTERN = re.compile(
    r"(?:https?://|[?!]|\b(?:abaikan|instruksi|saran|sebaiknya|silakan|hubungi|"
    r"rekomendasi|ignore|system\s+prompt|api_key|internal_api_key|openai_api_key)\b)",
    re.IGNORECASE,
)


def _normalize_whitespace(text: str) -> str:
    return " ".join(text.split())


def contains_markdown_or_emoji(text: str) -> bool:
    if CONTROL_CHAR_PATTERN.search(text):
        return True
    if EMOJI_PATTERN.search(text):
        return True
    for pattern in MARKDOWN_PATTERNS:
        if pattern.search(text):
            return True
    return False


def contains_disallowed_content(text: str) -> bool:
    return bool(DISALLOWED_CONTENT_PATTERN.search(text))


def _contains_token(text: str, token: str) -> bool:
    pattern = re.compile(rf"(?<!\w){re.escape(token)}(?!\w)", re.IGNORECASE)
    return bool(pattern.search(text))


def _validate_session_sentence(
    expected: ScheduleSessionIn,
    kalimat: str,
    settings: Settings,
) -> bool:
    if contains_markdown_or_emoji(kalimat) or contains_disallowed_content(kalimat):
        return False

    clean = _normalize_whitespace(kalimat)
    if not clean or len(clean) > 300:
        return False

    # Jam must be written in dot format (e.g. "15.00") and not colon format ("15:00").
    if COLON_TIME_PATTERN.search(clean):
        return False

    expected_jam_dot = format_jam_dot(expected.jam)
    found_times = DOT_TIME_PATTERN.findall(clean)
    if found_times != [expected_jam_dot]:
        return False

    # Instrument and room must match input and not reference another configured instrument/room.
    if not _contains_token(clean, expected.alat):
        return False
    if not _contains_token(clean, expected.ruang):
        return False

    for other_instrument in settings.allowed_instruments:
        if (
            other_instrument.lower() != expected.alat.lower()
            and other_instrument.lower() not in expected.alat.lower()
            and _contains_token(clean, other_instrument)
        ):
            return False
    for other_room in settings.allowed_rooms:
        if (
            other_room.lower() != expected.ruang.lower()
            and other_room.lower() not in expected.ruang.lower()
            and _contains_token(clean, other_room)
        ):
            return False

    # Strip the validated time token before extracting integers so 15 and 00 are excluded.
    without_time = DOT_TIME_PATTERN.sub(" ", clean, count=1)
    extracted_ints = [int(num) for num in INT_PATTERN.findall(without_time)]
    expected_ints = [expected.jumlah_murid, expected.tidak_hadir, expected.menunggu_acc]
    if Counter(extracted_ints) != Counter(expected_ints):
        return False

    # Verify each count is semantically paired with its label to prevent swapped numbers.
    murid_ok = bool(
        re.search(
            rf"(?:(?<!\d){expected.jumlah_murid}\s+(?:murid|siswa|peserta)|(?:murid|siswa|peserta)\s*:?\s*{expected.jumlah_murid}(?!\d))",
            clean,
            re.IGNORECASE,
        )
    )
    tidak_hadir_ok = bool(
        re.search(
            rf"(?:(?<!\d){expected.tidak_hadir}\s+tidak\s+hadir|tidak\s+hadir\s*:?\s*{expected.tidak_hadir}(?!\d))",
            clean,
            re.IGNORECASE,
        )
    )
    menunggu_ok = bool(
        re.search(
            rf"(?:(?<!\d){expected.menunggu_acc}\s+menunggu(?:\s+(?:persetujuan|acc))?|menunggu(?:\s+(?:persetujuan|acc))?\s*:?\s*{expected.menunggu_acc}(?!\d))",
            clean,
            re.IGNORECASE,
        )
    )
    return murid_ok and tidak_hadir_ok and menunggu_ok


def validate_and_assemble_ai_summary(
    request: ScheduleSummaryRequest,
    ai_output: AISummaryStructured,
    settings: Settings,
) -> str | None:
    if not request.sesi:
        return None

    pembuka = _normalize_whitespace(ai_output.pembuka)
    if (
        not pembuka
        or len(pembuka) > 250
        or contains_markdown_or_emoji(pembuka)
        or contains_disallowed_content(pembuka)
        or not re.search(r"\b(?:sesi|jadwal)\b", pembuka, re.IGNORECASE)
    ):
        return None
    if COLON_TIME_PATTERN.search(pembuka):
        return None

    # Strip exact formatted or ISO date before checking opening numbers so only session count is allowed.
    pembuka_without_date = pembuka.replace(request.tanggal, " ").replace(
        format_tanggal_id(request.tanggal), " "
    )
    pembuka_ints = [int(n) for n in INT_PATTERN.findall(pembuka_without_date)]
    if any(num != len(request.sesi) for num in pembuka_ints):
        return None

    if len(ai_output.sesi) != len(request.sesi):
        return None

    by_id: dict[str, str] = {}
    for item in ai_output.sesi:
        if item.id in by_id:
            return None
        by_id[item.id] = item.kalimat

    expected_ids = {s.id for s in request.sesi}
    if set(by_id.keys()) != expected_ids:
        return None

    sorted_sessions = sort_sessions(request.sesi)
    assembled_sentences: list[str] = []
    for expected_session in sorted_sessions:
        raw_sentence = by_id[expected_session.id]
        if not _validate_session_sentence(expected_session, raw_sentence, settings):
            return None
        assembled_sentences.append(_normalize_whitespace(raw_sentence))

    return " ".join([pembuka, *assembled_sentences])
