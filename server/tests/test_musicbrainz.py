import httpx
import respx
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

MBID = "123e4567-e89b-12d3-a456-426614174000"
UPSTREAM_URL = f"https://musicbrainz.org/ws/2/recording/{MBID}"
ROUTE_URL = f"/api/v1/musicbrainz/recording/{MBID}"


def make_settings(**overrides) -> Settings:
    kwargs = {
        "_env_file": None,
        "acoustid_api_key": "test-key",
        "musicbrainz_user_agent": "MyMusicPlayer/1.0 ( contact@example.com )",
        "acoustid_min_interval_seconds": 0,
        "musicbrainz_min_interval_seconds": 0,
    }
    kwargs.update(overrides)
    return Settings(**kwargs)


def make_client(settings: Settings | None = None) -> TestClient:
    return TestClient(create_app(settings or make_settings()))


def test_invalid_mbid_rejected() -> None:
    with make_client() as client:
        response = client.get("/api/v1/musicbrainz/recording/not-a-uuid")
    assert response.status_code == 422


@respx.mock
def test_recording_normalized_and_request_headers() -> None:
    route = respx.get(UPSTREAM_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "id": MBID,
                "title": "Track Title",
                "length": 215000,
                "artist-credit": [
                    {"artist": {"name": "Artist A"}, "joinphrase": " & "},
                    {"artist": {"name": "Artist B"}, "joinphrase": ""},
                ],
                "releases": [
                    {
                        "id": "rel-1",
                        "title": "Album Title",
                        "date": "2020-01-01",
                        "release-group": {"id": "123e4567-e89b-12d3-a456-426614174001"},
                    }
                ],
            },
        )
    )
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 200
    assert response.json() == {
        "id": MBID,
        "title": "Track Title",
        "artists": ["Artist A", "Artist B"],
        "artistCredit": "Artist A & Artist B",
        "durationMs": 215000,
        "album": {
            "releaseId": "rel-1",
            "releaseGroupId": "123e4567-e89b-12d3-a456-426614174001",
            "title": "Album Title",
            "date": "2020-01-01",
        },
    }
    request = route.calls.last.request
    assert request.headers["User-Agent"] == "MyMusicPlayer/1.0 ( contact@example.com )"
    assert request.headers["Accept"] == "application/json"
    assert request.url.params["fmt"] == "json"
    assert request.url.params["inc"] == "artists releases release-groups"


@respx.mock
def test_recording_null_album_and_missing_length() -> None:
    respx.get(UPSTREAM_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "id": MBID,
                "artist-credit": [{"artist": {"name": "Solo"}, "joinphrase": " feat. "}],
            },
        )
    )
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 200
    body = response.json()
    assert body["album"] is None
    assert body["durationMs"] is None
    assert body["title"] == ""
    assert body["artists"] == ["Solo"]
    assert body["artistCredit"] == "Solo"


@respx.mock
def test_upstream_429_maps_to_429_with_retry_after() -> None:
    respx.get(UPSTREAM_URL).mock(return_value=httpx.Response(429, headers={"Retry-After": "7"}))
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 429
    assert response.headers.get("Retry-After") == "7"


@respx.mock
def test_upstream_503_maps_to_503_with_retry_after() -> None:
    respx.get(UPSTREAM_URL).mock(return_value=httpx.Response(503, headers={"Retry-After": "3"}))
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 503
    assert response.headers.get("Retry-After") == "3"


@respx.mock
def test_upstream_500_maps_to_502() -> None:
    respx.get(UPSTREAM_URL).mock(return_value=httpx.Response(500))
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 502


@respx.mock
def test_upstream_timeout_maps_to_504() -> None:
    respx.get(UPSTREAM_URL).mock(side_effect=httpx.ReadTimeout("timed out"))
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 504


def test_missing_user_agent_returns_503() -> None:
    with respx.mock as router:
        route = router.get(UPSTREAM_URL).mock(return_value=httpx.Response(200, json={"id": MBID}))
        with make_client(make_settings(musicbrainz_user_agent="")) as client:
            response = client.get(ROUTE_URL)
        assert response.status_code == 503
        assert not route.called
