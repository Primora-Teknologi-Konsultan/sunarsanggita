from dataclasses import dataclass
import os

DEFAULT_ALLOWED_INSTRUMENTS = ("Drum", "Gitar", "Keyboard", "Piano", "Vocal", "Biola")
DEFAULT_ALLOWED_ROOMS = ("Neon", "Senja", "Monokrom", "Chord", "Melodi", "Tone", "Visit", "Studio Utama")
DEFAULT_OPENAI_MODEL = "gpt-6-luna"
PROMPT_VERSION = "v1"
DEFAULT_APP_ENV = "development"
DEFAULT_MAX_BODY_BYTES = 65536
DEFAULT_OPENAI_MAX_OUTPUT_TOKENS = 800
DEFAULT_RATE_LIMIT_PER_MINUTE = 30
MIN_PRODUCTION_KEY_LENGTH = 32


def _parse_csv_set(raw: str | None, default: tuple[str, ...]) -> frozenset[str]:
    if raw is None or not raw.strip():
        return frozenset(default)
    items = [item.strip() for item in raw.split(",") if item.strip()]
    return frozenset(items) if items else frozenset(default)


def _parse_csv_tuple(raw: str | None) -> tuple[str, ...]:
    if raw is None or not raw.strip():
        return ()
    return tuple(item.strip() for item in raw.split(",") if item.strip())


def _parse_positive_int(raw: str | None, default: int) -> int:
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw.strip())
    except ValueError:
        return default
    return value if value > 0 else default


@dataclass(frozen=True)
class Settings:
    openai_api_key: str
    openai_model: str
    internal_api_key: str
    allowed_instruments: frozenset[str]
    allowed_rooms: frozenset[str]
    app_env: str = DEFAULT_APP_ENV
    enable_docs: bool = False
    cors_allowed_origins: tuple[str, ...] = ()
    max_body_bytes: int = DEFAULT_MAX_BODY_BYTES
    openai_max_output_tokens: int = DEFAULT_OPENAI_MAX_OUTPUT_TOKENS
    rate_limit_per_minute: int = DEFAULT_RATE_LIMIT_PER_MINUTE
    prompt_version: str = PROMPT_VERSION
    openai_timeout_seconds: float = 10.0
    openai_max_retries: int = 1
    cache_max_size: int = 256


def get_settings() -> Settings:
    raw_model = os.environ.get("OPENAI_MODEL", "").strip()
    raw_env = os.environ.get("APP_ENV", "").strip().lower()
    raw_enable_docs = os.environ.get("ENABLE_DOCS", "").strip().lower()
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
        app_env=raw_env or DEFAULT_APP_ENV,
        enable_docs=raw_enable_docs == "true",
        cors_allowed_origins=_parse_csv_tuple(os.environ.get("CORS_ALLOWED_ORIGINS")),
        max_body_bytes=_parse_positive_int(
            os.environ.get("MAX_BODY_BYTES"), DEFAULT_MAX_BODY_BYTES
        ),
        openai_max_output_tokens=_parse_positive_int(
            os.environ.get("OPENAI_MAX_OUTPUT_TOKENS"), DEFAULT_OPENAI_MAX_OUTPUT_TOKENS
        ),
        rate_limit_per_minute=_parse_positive_int(
            os.environ.get("RATE_LIMIT_PER_MINUTE"), DEFAULT_RATE_LIMIT_PER_MINUTE
        ),
    )
