import httpx
from fastapi import HTTPException
from pydantic import ValidationError

from app.config import Settings
from app.schemas import MusicBrainzAlbum, MusicBrainzRecording

MUSICBRAINZ_RECORDING_URL = "https://musicbrainz.org/ws/2/recording/{mbid}"


def _raise_for_status(response: httpx.Response) -> None:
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
            status_code=response.status_code, detail=detail, headers=headers
        )
    if 400 <= response.status_code < 600:
        raise HTTPException(status_code=502, detail="Upstream service error")


async def get_recording(
    client: httpx.AsyncClient,
    settings: Settings,
    mbid: str,
) -> MusicBrainzRecording:
    if not settings.musicbrainz_user_agent:
        raise HTTPException(
            status_code=503, detail="MusicBrainz user agent is not configured"
        )
    try:
        response = await client.get(
            MUSICBRAINZ_RECORDING_URL.format(mbid=mbid),
            params={"inc": "artists releases release-groups", "fmt": "json"},
            headers={
                "User-Agent": settings.musicbrainz_user_agent,
                "Accept": "application/json",
            },
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504, detail="Upstream request timed out"
        ) from None
    except httpx.HTTPError:
        raise HTTPException(status_code=502, detail="Upstream service error") from None
    _raise_for_status(response)
    try:
        payload = response.json()
    except ValueError:
        raise HTTPException(status_code=502, detail="Upstream service error") from None
    if not isinstance(payload, dict):
        raise HTTPException(status_code=502, detail="Upstream service error")

    try:
        artists: list[str] = []
        credit_parts: list[str] = []
        artist_credit_entries = payload.get("artist-credit", []) or []
        for entry in artist_credit_entries:
            name = (entry.get("artist") or {}).get("name", "") or ""
            if name:
                artists.append(name)
            credit_parts.append(name + (entry.get("joinphrase") or ""))
        artist_credit = "".join(credit_parts)
        if artist_credit_entries:
            trailing = artist_credit_entries[-1].get("joinphrase") or ""
            if trailing and artist_credit.endswith(trailing):
                artist_credit = artist_credit[: -len(trailing)]
        if not artist_credit:
            artist_credit = artists[0] if artists else ""

        album: MusicBrainzAlbum | None = None
        releases = payload.get("releases") or []
        if releases:
            official_releases = []
            for release in releases:
                if not isinstance(release, dict):
                    continue
                status = release.get("status")
                if isinstance(status, str) and status.strip().lower() == "official":
                    official_releases.append(release)
            if official_releases:

                def _official_sort_key(item: tuple[int, dict]) -> tuple[int, str, int]:
                    index, release = item
                    date = release.get("date")
                    if isinstance(date, str) and date.strip():
                        return (0, date.strip(), index)
                    return (1, "", index)

                first = min(
                    enumerate(official_releases), key=_official_sort_key
                )[1]
            else:
                first = next(
                    (r for r in releases if isinstance(r, dict)), None
                )
            if first is not None:
                rg = first.get("release-group")
                rg_id = rg.get("id") if isinstance(rg, dict) else None
                album = MusicBrainzAlbum(
                    releaseId=first.get("id", "") or "",
                    releaseGroupId=rg_id or None,
                    title=first.get("title", "") or "",
                    date=first.get("date") or None,
                )

        raw_length = payload.get("length")
        duration_ms = (
            round(raw_length)
            if isinstance(raw_length, (int, float)) and not isinstance(raw_length, bool)
            else None
        )
        return MusicBrainzRecording(
            id=payload.get("id", "") or "",
            title=payload.get("title", "") or "",
            artists=artists,
            artistCredit=artist_credit,
            durationMs=duration_ms,
            album=album,
        )
    except (AttributeError, TypeError, ValueError, ValidationError):
        raise HTTPException(status_code=502, detail="Upstream service error") from None
