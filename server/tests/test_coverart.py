import httpx
import pytest
import respx
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

MBID = "123e4567-e89b-12d3-a456-426614174000"
RELEASE_URL = f"https://coverartarchive.org/release/{MBID}/front-500.jpg"
RELEASE_GROUP_URL = f"https://coverartarchive.org/release-group/{MBID}/front-500.jpg"
ARCHIVE_URL = "https://archive.org/download/example/front-500.jpg"
ROUTE_URL = f"/api/v1/coverart/release/{MBID}"
ROUTE_GROUP_URL = f"/api/v1/coverart/release-group/{MBID}"
IMAGE_BYTES = b"\xff\xd8\xff\xe0fake-jpeg-bytes"


def make_settings(**overrides) -> Settings:
    kwargs = {
        "_env_file": None,
        "acoustid_api_key": "test-key",
        "musicbrainz_user_agent": "MyMusicPlayer/1.0 ( contact@example.com )",
        "acoustid_min_interval_seconds": 0,
        "musicbrainz_min_interval_seconds": 0,
        "cover_art_min_interval_seconds": 0,
    }
    kwargs.update(overrides)
    return Settings(**kwargs)


def make_client(settings: Settings | None = None) -> TestClient:
    return TestClient(create_app(settings or make_settings()))


@respx.mock
def test_release_200_direct_image() -> None:
    route = respx.get(RELEASE_URL).mock(
        return_value=httpx.Response(
            200, content=IMAGE_BYTES, headers={"Content-Type": "image/jpeg"}
        )
    )
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 200
    assert response.content == IMAGE_BYTES
    assert response.headers["content-type"] == "image/jpeg"
    assert response.headers["cache-control"] == "public, max-age=86400"
    request = route.calls.last.request
    assert request.headers["User-Agent"] == "MyMusicPlayer/1.0 ( contact@example.com )"
    assert request.url.path == f"/release/{MBID}/front-500.jpg"


@respx.mock
def test_release_200_via_307_redirect() -> None:
    respx.get(RELEASE_URL).mock(
        return_value=httpx.Response(307, headers={"Location": ARCHIVE_URL})
    )
    archive_route = respx.get(ARCHIVE_URL).mock(
        return_value=httpx.Response(
            200, content=IMAGE_BYTES, headers={"Content-Type": "image/jpeg"}
        )
    )
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 200
    assert response.content == IMAGE_BYTES
    assert response.headers["content-type"] == "image/jpeg"
    assert archive_route.called


@respx.mock
def test_release_group_200() -> None:
    route = respx.get(RELEASE_GROUP_URL).mock(
        return_value=httpx.Response(
            200, content=IMAGE_BYTES, headers={"Content-Type": "image/jpeg"}
        )
    )
    with make_client() as client:
        response = client.get(ROUTE_GROUP_URL)
    assert response.status_code == 200
    assert response.content == IMAGE_BYTES
    assert route.calls.last.request.url.path == f"/release-group/{MBID}/front-500.jpg"


@pytest.mark.parametrize("size", [250, 500, 1200])
@respx.mock
def test_release_explicit_size_200(size: int) -> None:
    upstream_url = f"https://coverartarchive.org/release/{MBID}/front-{size}.jpg"
    route = respx.get(upstream_url).mock(
        return_value=httpx.Response(
            200, content=IMAGE_BYTES, headers={"Content-Type": "image/jpeg"}
        )
    )
    with make_client() as client:
        response = client.get(ROUTE_URL, params={"size": size})
    assert response.status_code == 200
    assert response.content == IMAGE_BYTES
    assert route.calls.last.request.url.path == f"/release/{MBID}/front-{size}.jpg"


@respx.mock
def test_release_group_explicit_size_500_200() -> None:
    route = respx.get(RELEASE_GROUP_URL).mock(
        return_value=httpx.Response(
            200, content=IMAGE_BYTES, headers={"Content-Type": "image/jpeg"}
        )
    )
    with make_client() as client:
        response = client.get(ROUTE_GROUP_URL, params={"size": 500})
    assert response.status_code == 200
    assert response.content == IMAGE_BYTES
    assert route.calls.last.request.url.path == f"/release-group/{MBID}/front-500.jpg"


@respx.mock
def test_upstream_404_maps_to_404() -> None:
    respx.get(RELEASE_URL).mock(return_value=httpx.Response(404))
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 404


@respx.mock
def test_upstream_429_maps_to_429_with_retry_after() -> None:
    respx.get(RELEASE_URL).mock(
        return_value=httpx.Response(429, headers={"Retry-After": "7"})
    )
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 429
    assert response.headers.get("Retry-After") == "7"


@respx.mock
def test_upstream_503_maps_to_503_with_retry_after() -> None:
    respx.get(RELEASE_URL).mock(
        return_value=httpx.Response(503, headers={"Retry-After": "5"})
    )
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 503
    assert response.headers.get("Retry-After") == "5"


@respx.mock
def test_cover_art_uses_configured_timeout() -> None:
    route = respx.get(RELEASE_URL).mock(
        return_value=httpx.Response(
            200, content=IMAGE_BYTES, headers={"Content-Type": "image/jpeg"}
        )
    )
    with make_client(make_settings(cover_art_timeout_seconds=27.0)) as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 200
    assert route.calls.last.request.extensions["timeout"]["read"] == 27.0


@respx.mock
def test_upstream_500_maps_to_502() -> None:
    respx.get(RELEASE_URL).mock(return_value=httpx.Response(500))
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 502


@respx.mock
def test_upstream_timeout_maps_to_504() -> None:
    respx.get(RELEASE_URL).mock(side_effect=httpx.ReadTimeout("timed out"))
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 504


def test_missing_user_agent_returns_503() -> None:
    with respx.mock as router:
        route = router.get(RELEASE_URL).mock(
            return_value=httpx.Response(
                200, content=IMAGE_BYTES, headers={"Content-Type": "image/jpeg"}
            )
        )
        with make_client(make_settings(musicbrainz_user_agent="")) as client:
            response = client.get(ROUTE_URL)
        assert response.status_code == 503
        assert not route.called


def test_invalid_mbid_rejected() -> None:
    with make_client() as client:
        response = client.get("/api/v1/coverart/release/not-a-uuid")
    assert response.status_code == 422


@pytest.mark.parametrize("size", [999, "abc", ""])
def test_invalid_size_rejected(size: int | str) -> None:
    with make_client() as client:
        response = client.get(ROUTE_URL, params={"size": size})
    assert response.status_code == 422


@respx.mock
def test_non_image_content_type_maps_to_502() -> None:
    respx.get(RELEASE_URL).mock(
        return_value=httpx.Response(
            200, content=b"<html></html>", headers={"Content-Type": "text/html"}
        )
    )
    with make_client() as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 502


@respx.mock
def test_oversized_body_maps_to_502() -> None:
    respx.get(RELEASE_URL).mock(
        return_value=httpx.Response(
            200, content=b"12345", headers={"Content-Type": "image/jpeg"}
        )
    )
    with make_client(make_settings(cover_art_max_bytes=4)) as client:
        response = client.get(ROUTE_URL)
    assert response.status_code == 502
