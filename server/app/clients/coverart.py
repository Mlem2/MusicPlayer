import httpx
from fastapi import HTTPException

from app.config import Settings

COVER_ART_URL = "https://coverartarchive.org/{kind}/{mbid}/front-{size}.jpg"


async def get_cover_art(
    client: httpx.AsyncClient,
    settings: Settings,
    kind: str,
    mbid: str,
    size: int,
) -> tuple[bytes, str]:
    if not settings.musicbrainz_user_agent:
        raise HTTPException(
            status_code=503, detail="MusicBrainz user agent is not configured"
        )
    url = COVER_ART_URL.format(kind=kind, mbid=mbid, size=size)
    try:
        async with client.stream(
            "GET",
            url,
            headers={"User-Agent": settings.musicbrainz_user_agent},
            follow_redirects=True,
            timeout=settings.cover_art_timeout_seconds,
        ) as response:
            if response.status_code == 404:
                raise HTTPException(status_code=404, detail="Cover art not found")
            if response.status_code in (429, 503):
                headers = {}
                retry_after = response.headers.get("Retry-After")
                if retry_after is not None:
                    headers["Retry-After"] = retry_after
                detail = (
                    "Upstream rate limit exceeded"
                    if response.status_code == 429
                    else "Upstream service unavailable"
                )
                raise HTTPException(
                    status_code=response.status_code,
                    detail=detail,
                    headers=headers,
                )
            if response.status_code >= 400:
                raise HTTPException(status_code=502, detail="Upstream service error")
            content_type = (response.headers.get("Content-Type") or "").strip()
            if not content_type.lower().startswith("image/"):
                raise HTTPException(status_code=502, detail="Upstream service error")
            content_length = response.headers.get("Content-Length")
            if content_length is not None:
                try:
                    if int(content_length) > settings.cover_art_max_bytes:
                        raise HTTPException(
                            status_code=502, detail="Upstream service error"
                        )
                except ValueError:
                    pass
            body = bytearray()
            async for chunk in response.aiter_bytes():
                if len(body) + len(chunk) > settings.cover_art_max_bytes:
                    raise HTTPException(
                        status_code=502, detail="Upstream service error"
                    )
                body.extend(chunk)
            if not body:
                raise HTTPException(status_code=502, detail="Upstream service error")
            return bytes(body), content_type
    except HTTPException:
        raise
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504, detail="Upstream request timed out"
        ) from None
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Upstream service error") from None
