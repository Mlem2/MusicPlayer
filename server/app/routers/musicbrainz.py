from uuid import UUID

from fastapi import APIRouter, HTTPException, Request

from app.clients.musicbrainz import get_recording
from app.schemas import MusicBrainzRecording

router = APIRouter(prefix="/api/v1/musicbrainz", tags=["musicbrainz"])


@router.get("/recording/{mbid}", response_model=MusicBrainzRecording)
async def recording(mbid: UUID, request: Request) -> MusicBrainzRecording:
    if not request.app.state.settings.musicbrainz_user_agent:
        raise HTTPException(status_code=503, detail="MusicBrainz user agent is not configured")
    limiter = request.app.state.musicbrainz_limiter
    await limiter.acquire()
    return await get_recording(
        client=request.app.state.http_client,
        settings=request.app.state.settings,
        mbid=str(mbid),
    )
