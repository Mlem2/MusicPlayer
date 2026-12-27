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


def _fetch_album(releases: list) -> dict:
    with respx.mock:
        respx.get(UPSTREAM_URL).mock(
            return_value=httpx.Response(
                200,
                json={"id": MBID, "title": "Track Title", "releases": releases},
            )
        )
        with make_client() as client:
            response = client.get(ROUTE_URL)
    assert response.status_code == 200
    return response.json()["album"]


@respx.mock
def test_recording_prefers_official_release_over_first() -> None:
    album = _fetch_album(
        [
            {
                "id": "promo-1",
                "title": "Promo Release",
                "date": "2018-01-01",
                "status": "Promotion",
                "release-group": {"id": "rg-promo"},
            },
            {
                "id": "official-1",
                "title": "Official Release",
                "date": "2020-01-01",
                "status": "Official",
                "release-group": {"id": "rg-official"},
            },
        ]
    )
    assert album == {
        "releaseId": "official-1",
        "releaseGroupId": "rg-official",
        "title": "Official Release",
        "date": "2020-01-01",
    }


@respx.mock
def test_recording_official_earliest_dated_wins_and_empty_date_sorts_last() -> None:
    album = _fetch_album(
        [
            {
                "id": "official-undated",
                "title": "Undated Official",
                "status": "official",
                "release-group": {"id": "rg-undated"},
            },
            {
                "id": "official-2021",
                "title": "Later Official",
                "date": "2021-06-01",
                "status": " Official ",
                "release-group": {"id": "rg-2021"},
            },
            {
                "id": "official-2019",
                "title": "Earliest Official",
                "date": "2019-06-01",
                "status": "OFFICIAL",
                "release-group": {"id": "rg-2019"},
            },
        ]
    )
    assert album["releaseId"] == "official-2019"
    assert album["title"] == "Earliest Official"
    assert album["date"] == "2019-06-01"


@respx.mock
def test_recording_official_same_date_keeps_original_order() -> None:
    album = _fetch_album(
        [
            {
                "id": "official-first",
                "title": "First Official",
                "date": "2020-01-01",
                "status": "Official",
            },
            {
                "id": "official-second",
                "title": "Second Official",
                "date": "2020-01-01",
                "status": "Official",
            },
        ]
    )
    assert album["releaseId"] == "official-first"


@respx.mock
def test_recording_no_official_falls_back_to_first_release() -> None:
    album = _fetch_album(
        [
            {
                "id": "bootleg-1",
                "title": "Bootleg Release",
                "date": "2015-01-01",
                "status": "Bootleg",
                "release-group": {"id": "rg-bootleg"},
            },
            {
                "id": "promotion-1",
                "title": "Promotion Release",
                "date": "2014-01-01",
                "status": "Promotion",
                "release-group": {"id": "rg-promotion"},
            },
        ]
    )
    assert album["releaseId"] == "bootleg-1"
    assert album["title"] == "Bootleg Release"


@respx.mock
def test_recording_missing_or_null_status_handled_safely() -> None:
    album = _fetch_album(
        [
            {
                "id": "no-status-1",
                "title": "No Status Release",
                "date": "2010-01-01",
            },
            {
                "id": "null-status-1",
                "title": "Null Status Release",
                "date": "2011-01-01",
                "status": None,
            },
            {
                "id": "official-1",
                "title": "Official Release",
                "date": "2020-01-01",
                "status": "Official",
            },
        ]
    )
    assert album["releaseId"] == "official-1"


@respx.mock
def test_recording_all_status_missing_falls_back_to_first_release() -> None:
    album = _fetch_album(
        [
            {
                "id": "no-status-1",
                "title": "First No Status",
                "date": "2010-01-01",
                "status": None,
            },
            {
                "id": "no-status-2",
                "title": "Second No Status",
                "date": "2009-01-01",
            },
        ]
    )
    assert album["releaseId"] == "no-status-1"


@respx.mock
def test_recording_non_dict_first_release_skipped_in_fallback() -> None:
    album = _fetch_album(
        [
            None,
            {
                "id": "valid-1",
                "title": "Valid Release",
                "date": "2020-01-01",
                "release-group": {"id": "rg-valid"},
            },
        ]
    )
    assert album == {
        "releaseId": "valid-1",
        "releaseGroupId": "rg-valid",
        "title": "Valid Release",
        "date": "2020-01-01",
    }
