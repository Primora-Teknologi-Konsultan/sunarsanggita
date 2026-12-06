from dataclasses import dataclass
import os

DEFAULT_ALLOWED_INSTRUMENTS = ("Drum", "Gitar", "Keyboard", "Piano", "Vocal", "Biola")
DEFAULT_ALLOWED_ROOMS = ("Neon", "Senja", "Monokrom", "Chord", "Melodi", "Tone", "Visit", "Studio Utama")
DEFAULT_OPENAI_MODEL = "gpt-6-luna"
PROMPT_VERSION = "v1"


def _parse_csv_set(raw: str | None, default: tuple[str, ...]) -> frozenset[str]:
    if raw is None or not raw.strip():
        return frozenset(default)
    items = [item.strip() for item in raw.split(",") if item.strip()]
    return frozenset(items) if items else frozenset(default)


@dataclass(frozen=True)
class Settings:
    openai_api_key: str
    openai_model: str
    internal_api_key: str
    allowed_instruments: frozenset[str]
    allowed_rooms: frozenset[str]
    prompt_version: str = PROMPT_VERSION
    openai_timeout_seconds: float = 10.0
    openai_max_retries: int = 1
    cache_max_size: int = 256


def get_settings() -> Settings:
    raw_model = os.environ.get("OPENAI_MODEL", "").strip()
    return Settings(
        openai_api_key=os.environ.get("OPENAI_API_KEY", "").strip(),
        openai_model=raw_model or DEFAULT_OPENAI_MODEL,
        internal_api_key=os.environ.get("INTERNAL_API_KEY", "").strip(),
        allowed_instruments=_parse_csv_set(
            os.environ.get("ALLOWED_INSTRUMENTS"), DEFAULT_ALLOWED_INSTRUMENTS
        ),
        allowed_rooms=_parse_csv_set(
            os.environ.get("ALLOWED_ROOMS"), DEFAULT_ALLOWED_ROOMS
        ),
    )
