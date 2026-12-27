from urllib.parse import parse_qs

import httpx
import respx
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

UPSTREAM_URL = "https://api.acoustid.org/v2/lookup"
LOOKUP_URL = "/api/v1/acoustid/lookup"


def make_settings(**overrides) -> Settings:
    kwargs = {
        "_env_file": None,
        "acoustid_api_key": "test-acoustid-key",
        "musicbrainz_user_agent": "Test/1.0 ( test@example.com )",
        "acoustid_min_interval_seconds": 0,
        "musicbrainz_min_interval_seconds": 0,
    }
    kwargs.update(overrides)
    return Settings(**kwargs)


def make_client(settings: Settings | None = None) -> TestClient:
    return TestClient(create_app(settings or make_settings()))


def test_empty_fingerprint_rejected() -> None:
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "   ", "duration": 10})
    assert response.status_code == 422


def test_non_positive_duration_rejected() -> None:
    with make_client() as client:
        for duration in (0, -1.5):
            response = client.post(LOOKUP_URL, json={"fingerprint": "abc", "duration": duration})
            assert response.status_code == 422


@respx.mock
def test_lookup_form_encoded_and_normalized() -> None:
    route = respx.post(UPSTREAM_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "status": "ok",
                "results": [
                    {
                        "id": "result-1",
                        "score": 0.98,
                        "recordings": [
                            {
                                "id": "mbid-1",
                                "title": "Track Title",
                                "artists": [{"name": "Artist Name"}],
                                "duration": 215,
                            },
                            {"id": "mbid-2"},
                        ],
                    }
                ],
            },
        )
    )
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp-abc", "duration": 215.4})
    assert response.status_code == 200
    assert response.json() == {
        "results": [
            {
                "id": "result-1",
                "score": 0.98,
                "recordings": [
                    {"id": "mbid-1", "title": "Track Title", "artists": ["Artist Name"], "duration": 215},
                    {"id": "mbid-2", "title": "", "artists": [], "duration": None},
                ],
            }
        ]
    }
    request = route.calls.last.request
    assert request.method == "POST"
    assert "application/x-www-form-urlencoded" in request.headers["Content-Type"]
    form = parse_qs(request.content.decode())
    assert form["client"] == ["test-acoustid-key"]
    assert form["fingerprint"] == ["fp-abc"]
    assert form["duration"] == ["215"]
    assert form["format"] == ["json"]
    assert form["meta"] == ["recordings"]


@respx.mock
def test_duration_rounds_half_up() -> None:
    route = respx.post(UPSTREAM_URL).mock(
        return_value=httpx.Response(200, json={"status": "ok", "results": []})
    )
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 215.5})
        assert response.status_code == 200
        form = parse_qs(route.calls.last.request.content.decode())
        assert form["duration"] == ["216"]
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 214.5})
        assert response.status_code == 200
        form = parse_qs(route.calls.last.request.content.decode())
        assert form["duration"] == ["215"]


def test_nan_duration_rejected() -> None:
    with make_client() as client:
        response = client.post(
            LOOKUP_URL,
            content='{"fingerprint": "fp", "duration": NaN}',
            headers={"Content-Type": "application/json"},
        )
    assert response.status_code == 422


def test_oversized_fingerprint_rejected() -> None:
    with make_client() as client:
        response = client.post(
            LOOKUP_URL, json={"fingerprint": "a" * 65_537, "duration": 10}
        )
    assert response.status_code == 422


@respx.mock
def test_fractional_recording_duration_rounds_to_int() -> None:
    respx.post(UPSTREAM_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "status": "ok",
                "results": [
                    {
                        "id": "result-1",
                        "score": 1.0,
                        "recordings": [{"id": "mbid-1", "duration": 637.333}],
                    }
                ],
            },
        )
    )
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 641})
    assert response.status_code == 200
    assert response.json()["results"][0]["recordings"][0]["duration"] == 637


@respx.mock
def test_malformed_payload_maps_to_502() -> None:
    # Fractional durations are now coerced (see regression test above); a
    # genuinely invalid field type (non-string title) still maps to 502.
    respx.post(UPSTREAM_URL).mock(
        return_value=httpx.Response(
            200,
            json={
                "status": "ok",
                "results": [
                    {
                        "id": "result-1",
                        "score": 0.9,
                        "recordings": [{"id": "mbid-1", "title": {"bogus": True}}],
                    }
                ],
            },
        )
    )
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 10})
    assert response.status_code == 502


@respx.mock
def test_non_dict_result_maps_to_502() -> None:
    respx.post(UPSTREAM_URL).mock(
        return_value=httpx.Response(200, json={"status": "ok", "results": ["bogus"]})
    )
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 10})
    assert response.status_code == 502


@respx.mock
def test_upstream_429_maps_to_429_with_retry_after() -> None:
    respx.post(UPSTREAM_URL).mock(return_value=httpx.Response(429, headers={"Retry-After": "42"}))
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 10})
    assert response.status_code == 429
    assert response.headers.get("Retry-After") == "42"


@respx.mock
def test_upstream_503_maps_to_503_with_retry_after() -> None:
    respx.post(UPSTREAM_URL).mock(return_value=httpx.Response(503, headers={"Retry-After": "6"}))
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 10})
    assert response.status_code == 503
    assert response.headers.get("Retry-After") == "6"


@respx.mock
def test_upstream_500_maps_to_502() -> None:
    respx.post(UPSTREAM_URL).mock(return_value=httpx.Response(500, json={"error": "boom"}))
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 10})
    assert response.status_code == 502
    assert "test-acoustid-key" not in response.text


@respx.mock
def test_upstream_timeout_maps_to_504() -> None:
    respx.post(UPSTREAM_URL).mock(side_effect=httpx.ReadTimeout("timed out"))
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 10})
    assert response.status_code == 504


@respx.mock
def test_non_ok_status_maps_to_502() -> None:
    respx.post(UPSTREAM_URL).mock(
        return_value=httpx.Response(200, json={"status": "error", "error": {"message": "bad"}})
    )
    with make_client() as client:
        response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 10})
    assert response.status_code == 502


def test_missing_api_key_returns_503() -> None:
    with respx.mock as router:
        route = router.post(UPSTREAM_URL).mock(return_value=httpx.Response(200, json={"status": "ok", "results": []}))
        with make_client(make_settings(acoustid_api_key="")) as client:
            response = client.post(LOOKUP_URL, json={"fingerprint": "fp", "duration": 10})
        assert response.status_code == 503
        assert not route.called
