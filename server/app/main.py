import math
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.clients.rate_limit import RateLimiter
from app.config import Settings
from app.routers import acoustid, coverart, health, musicbrainz


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings: Settings = app.state.settings
    app.state.http_client = httpx.AsyncClient(timeout=settings.upstream_timeout_seconds)
    app.state.acoustid_limiter = RateLimiter(settings.acoustid_min_interval_seconds)
    app.state.musicbrainz_limiter = RateLimiter(
        settings.musicbrainz_min_interval_seconds
    )
    app.state.cover_art_limiter = RateLimiter(settings.cover_art_min_interval_seconds)
    try:
        yield
    finally:
        await app.state.http_client.aclose()


def _sanitize_for_json(value: Any) -> Any:
    if isinstance(value, float) and not math.isfinite(value):
        return repr(value)
    if isinstance(value, dict):
        return {key: _sanitize_for_json(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_sanitize_for_json(item) for item in value]
    if value is None or isinstance(value, (str, int, bool)):
        return value
    return str(value)


async def _validation_exception_handler(
    request: Request, exc: Exception
) -> JSONResponse:
    # Default handler fails to render non-finite (NaN/inf) inputs in error
    # details; sanitize them so invalid durations still return a clean 422.
    assert isinstance(exc, RequestValidationError)
    return JSONResponse(
        status_code=422,
        content={"detail": _sanitize_for_json(exc.errors())},
    )


def create_app(settings: Settings | None = None) -> FastAPI:
    resolved_settings = settings if settings is not None else Settings()
    application = FastAPI(title="MyMusicPlayer Proxy", lifespan=lifespan)
    application.add_exception_handler(
        RequestValidationError, _validation_exception_handler
    )
    application.state.settings = resolved_settings
    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.allowed_origins_list,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )
    application.include_router(health.router)
    application.include_router(acoustid.router)
    application.include_router(musicbrainz.router)
    application.include_router(coverart.router)
    return application


app = create_app()
