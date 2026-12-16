from collections import deque
import threading
import time

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.ai_client import OpenAISummaryClient, SummaryModelClient
from app.auth import require_internal_key
from app.cache import SummaryCache, build_cache_key
from app.config import MIN_PRODUCTION_KEY_LENGTH, get_settings
from app.intent_router import intent_router
from app.schemas import ScheduleSummaryRequest, ScheduleSummaryResponse
from app.template_summary import build_template_summary
from app.validators import validate_and_assemble_ai_summary

summary_cache = SummaryCache()
_model_client: SummaryModelClient = OpenAISummaryClient()


class InMemoryRateLimiter:
    def __init__(self, window_seconds: float = 60.0) -> None:
        self._window_seconds = window_seconds
        self._timestamps: deque[float] = deque()
        self._lock = threading.Lock()

    def clear(self) -> None:
        with self._lock:
            self._timestamps.clear()

    def check_and_consume(self, limit: int) -> int | None:
        now = time.monotonic()
        cutoff = now - self._window_seconds
        with self._lock:
            while self._timestamps and self._timestamps[0] <= cutoff:
                self._timestamps.popleft()
            if len(self._timestamps) >= limit:
                retry_after = max(1, int(self._window_seconds - (now - self._timestamps[0])) + 1)
                return retry_after
            self._timestamps.append(now)
            return None


schedule_rate_limiter = InMemoryRateLimiter()


def get_model_client() -> SummaryModelClient:
    return _model_client


def create_app() -> FastAPI:
    settings = get_settings()

    if any(origin == "*" for origin in settings.cors_allowed_origins):
        raise ValueError("Wildcard CORS origin '*' is not allowed")

    if settings.app_env == "production":
        if settings.enable_docs:
            raise ValueError("API documentation cannot be enabled in production")
        if not settings.internal_api_key or len(settings.internal_api_key) < MIN_PRODUCTION_KEY_LENGTH:
            raise ValueError(
                "INTERNAL_API_KEY must be configured with at least 32 characters in production"
            )

    app = FastAPI(
        title="Sunar Sanggita AI Service",
        version="0.1.0",
        docs_url="/docs" if settings.enable_docs else None,
        redoc_url="/redoc" if settings.enable_docs else None,
        openapi_url="/openapi.json" if settings.enable_docs else None,
    )

    if settings.cors_allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=list(settings.cors_allowed_origins),
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type", "X-Internal-Key"],
            allow_credentials=False,
        )

    @app.middleware("http")
    async def enforce_auth_and_body_limit(request: Request, call_next):
        path = request.url.path
        public_paths = {"/health", "/docs", "/redoc", "/openapi.json"}

        if path not in public_paths:
            try:
                require_internal_key(request.headers.get("x-internal-key"))
            except HTTPException as exc:
                return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

            max_bytes = get_settings().max_body_bytes
            chunks: list[bytes] = []
            total = 0
            async for chunk in request.stream():
                total += len(chunk)
                if total > max_bytes:
                    return JSONResponse(status_code=413, content={"detail": "Payload too large"})
                chunks.append(chunk)
            request._body = b"".join(chunks)

        return await call_next(request)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request,
        _exc: RequestValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={"detail": "Invalid request payload"},
        )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(
        _request: Request,
        exc: HTTPException,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request,
        _exc: Exception,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Internal server error"},
        )

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post(
        "/ai/schedule-summary",
        response_model=ScheduleSummaryResponse,
        dependencies=[Depends(require_internal_key)],
    )
    async def create_schedule_summary(
        payload: ScheduleSummaryRequest,
        model_client: SummaryModelClient = Depends(get_model_client),
    ) -> ScheduleSummaryResponse | JSONResponse:
        settings = get_settings()
        retry_after = schedule_rate_limiter.check_and_consume(settings.rate_limit_per_minute)
        if retry_after is not None:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests"},
                headers={"Retry-After": str(retry_after)},
            )

        if not payload.sesi:
            return ScheduleSummaryResponse(
                tanggal=payload.tanggal,
                ringkasan=build_template_summary(payload),
                sumber="template",
            )

        if settings.openai_api_key:
            cache_key = build_cache_key(
                payload,
                model=settings.openai_model,
                prompt_version=settings.prompt_version,
            )
            cached_summary = summary_cache.get(cache_key)
            if cached_summary is not None:
                return ScheduleSummaryResponse(
                    tanggal=payload.tanggal,
                    ringkasan=cached_summary,
                    sumber="ai",
                )

            try:
                ai_output = await model_client.generate(payload, settings)
            except Exception:
                ai_output = None
            if ai_output is not None:
                assembled = validate_and_assemble_ai_summary(payload, ai_output, settings)
                if assembled is not None:
                    summary_cache.set(cache_key, assembled)
                    return ScheduleSummaryResponse(
                        tanggal=payload.tanggal,
                        ringkasan=assembled,
                        sumber="ai",
                    )

        return ScheduleSummaryResponse(
            tanggal=payload.tanggal,
            ringkasan=build_template_summary(payload),
            sumber="template",
        )

    app.include_router(intent_router, dependencies=[Depends(require_internal_key)])

    return app


app = create_app()
