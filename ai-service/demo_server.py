import os
from pathlib import Path

from dotenv import dotenv_values
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
import httpx
import uvicorn

from app.schemas import ScheduleSummaryRequest

BASE_DIR = Path(__file__).resolve().parent
DEMO_HTML_PATH = BASE_DIR / "demo_ui" / "index.html"
ENV_PATH = BASE_DIR / ".env"
UPSTREAM_URL = "http://127.0.0.1:8000/ai/schedule-summary"


def _read_internal_key() -> str:
    env_key = os.environ.get("INTERNAL_API_KEY", "").strip()
    if env_key:
        return env_key
    if ENV_PATH.is_file():
        return (dotenv_values(ENV_PATH).get("INTERNAL_API_KEY") or "").strip()
    return ""


def create_demo_app() -> FastAPI:
    demo_app = FastAPI(
        title="Sunar Sanggita Demo UI Server",
        version="0.1.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )

    @demo_app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request,
        _exc: RequestValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={"detail": "Data jadwal belum valid. Periksa kembali isian Anda."},
        )

    @demo_app.exception_handler(HTTPException)
    async def http_exception_handler(
        _request: Request,
        exc: HTTPException,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
        )

    @demo_app.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request,
        _exc: Exception,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Terjadi kendala pada server demo. Silakan coba lagi."},
        )

    @demo_app.get("/")
    async def serve_demo_page() -> FileResponse:
        return FileResponse(DEMO_HTML_PATH, media_type="text/html; charset=utf-8")

    @demo_app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @demo_app.post("/api/schedule-summary")
    async def proxy_schedule_summary(payload: ScheduleSummaryRequest) -> JSONResponse:
        internal_key = _read_internal_key()
        if not internal_key:
            return JSONResponse(
                status_code=503,
                content={"detail": "Layanan ringkasan belum siap digunakan."},
            )

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                upstream_response = await client.post(
                    UPSTREAM_URL,
                    json=payload.model_dump(),
                    headers={"X-Internal-Key": internal_key},
                )
        except httpx.TimeoutException:
            return JSONResponse(
                status_code=504,
                content={"detail": "Permintaan ringkasan melebihi batas waktu. Silakan coba lagi."},
            )
        except httpx.HTTPError:
            return JSONResponse(
                status_code=503,
                content={"detail": "Tidak dapat terhubung ke layanan ringkasan. Pastikan server utama berjalan."},
            )

        if upstream_response.status_code == 422:
            return JSONResponse(
                status_code=422,
                content={"detail": "Data jadwal belum valid. Periksa kembali isian Anda."},
            )

        if upstream_response.status_code != 200:
            return JSONResponse(
                status_code=502,
                content={"detail": "Layanan ringkasan sedang mengalami kendala. Silakan coba lagi."},
            )

        data = upstream_response.json()
        return JSONResponse(
            status_code=200,
            content={
                "tanggal": data.get("tanggal", payload.tanggal),
                "ringkasan": data.get("ringkasan", ""),
                "sumber": data.get("sumber", "template"),
            },
        )

    return demo_app


app = create_demo_app()

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8001)
