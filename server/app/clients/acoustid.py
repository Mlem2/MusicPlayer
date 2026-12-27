import httpx
from fastapi import HTTPException
from pydantic import ValidationError

from app.config import Settings
from app.schemas import AcoustIdLookupResponse, AcoustIdRecording, AcoustIdResult

ACOUSTID_LOOKUP_URL = "https://api.acoustid.org/v2/lookup"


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


async def lookup_acoustid(
    client: httpx.AsyncClient,
    settings: Settings,
    fingerprint: str,
    duration: float,
) -> AcoustIdLookupResponse:
    if not settings.acoustid_api_key:
        raise HTTPException(
            status_code=503, detail="AcoustID API key is not configured"
        )
    data = {
        "client": settings.acoustid_api_key,
        "fingerprint": fingerprint,
        "duration": str(int(duration + 0.5)),
        "format": "json",
        "meta": "recordings",
    }
    try:
        response = await client.post(ACOUSTID_LOOKUP_URL, data=data)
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
    if not isinstance(payload, dict) or payload.get("status") != "ok":
        raise HTTPException(status_code=502, detail="Upstream service error")

    try:
        results: list[AcoustIdResult] = []
        for result in payload.get("results", []) or []:
            recordings: list[AcoustIdRecording] = []
            for rec in result.get("recordings", []) or []:
                raw_duration = rec.get("duration")
                recording_duration = (
                    round(raw_duration)
                    if isinstance(raw_duration, (int, float))
                    and not isinstance(raw_duration, bool)
                    else None
                )
                recordings.append(
                    AcoustIdRecording(
                        id=rec.get("id", "") or "",
                        title=rec.get("title", "") or "",
                        artists=[
                            a["name"]
                            for a in (rec.get("artists") or [])
                            if isinstance(a, dict) and a.get("name")
                        ],
                        duration=recording_duration,
                    )
                )
            results.append(
                AcoustIdResult(
                    id=result.get("id", "") or "",
                    score=result.get("score", 0.0) or 0.0,
                    recordings=recordings,
                )
            )
        return AcoustIdLookupResponse(results=results)
    except (AttributeError, TypeError, ValueError, ValidationError):
        raise HTTPException(status_code=502, detail="Upstream service error") from None
