from fastapi import APIRouter, HTTPException, Request

from app.clients.acoustid import lookup_acoustid
from app.schemas import AcoustIdLookupRequest, AcoustIdLookupResponse

router = APIRouter(prefix="/api/v1/acoustid", tags=["acoustid"])


@router.post("/lookup", response_model=AcoustIdLookupResponse)
async def lookup(
    payload: AcoustIdLookupRequest, request: Request
) -> AcoustIdLookupResponse:
    if not request.app.state.settings.acoustid_api_key:
        raise HTTPException(
            status_code=503, detail="AcoustID API key is not configured"
        )
    limiter = request.app.state.acoustid_limiter
    await limiter.acquire()
    return await lookup_acoustid(
        client=request.app.state.http_client,
        settings=request.app.state.settings,
        fingerprint=payload.fingerprint,
        duration=payload.duration,
    )
