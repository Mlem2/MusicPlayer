from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response

from app.clients.coverart import get_cover_art

router = APIRouter(prefix="/api/v1/coverart", tags=["coverart"])


async def _cover_art(
    kind: str, mbid: UUID, request: Request, size: Literal[250, 500, 1200]
) -> Response:
    if not request.app.state.settings.musicbrainz_user_agent:
        raise HTTPException(
            status_code=503, detail="MusicBrainz user agent is not configured"
        )
    limiter = request.app.state.cover_art_limiter
    await limiter.acquire()
    content, content_type = await get_cover_art(
        client=request.app.state.http_client,
        settings=request.app.state.settings,
        kind=kind,
        mbid=str(mbid),
        size=size,
    )
    return Response(
        content=content,
        media_type=content_type,
        headers={"Cache-Control": "public, max-age=86400"},
    )


@router.get("/release/{mbid}")
async def cover_art_release(
    mbid: UUID,
    request: Request,
    size: Literal[250, 500, 1200] = 500,
) -> Response:
    return await _cover_art("release", mbid, request, size)


@router.get("/release-group/{mbid}")
async def cover_art_release_group(
    mbid: UUID,
    request: Request,
    size: Literal[250, 500, 1200] = 500,
) -> Response:
    return await _cover_art("release-group", mbid, request, size)
