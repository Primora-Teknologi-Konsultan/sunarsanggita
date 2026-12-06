from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.ai_client import OpenAISummaryClient, SummaryModelClient
from app.auth import require_internal_key
from app.cache import SummaryCache, build_cache_key
from app.config import get_settings
from app.schemas import ScheduleSummaryRequest, ScheduleSummaryResponse
from app.template_summary import build_template_summary
from app.validators import validate_and_assemble_ai_summary

summary_cache = SummaryCache()
_model_client: SummaryModelClient = OpenAISummaryClient()


def get_model_client() -> SummaryModelClient:
    return _model_client


def create_app() -> FastAPI:
    app = FastAPI(
        title="Sunar Sanggita AI Service",
        version="0.1.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )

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
    ) -> ScheduleSummaryResponse:
        if not payload.sesi:
            return ScheduleSummaryResponse(
                tanggal=payload.tanggal,
                ringkasan=build_template_summary(payload),
                sumber="template",
            )

        settings = get_settings()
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

    return app


app = create_app()
