# server/AGENTS.md

FastAPI proxy backend for MyMusicPlayer. This iteration proxies **AcoustID**,
**MusicBrainz**, and **Cover Art Archive** (via the MusicBrainz user agent),
keeping their API keys server-side. Cloudflare R2, accounts,
and file syncing are out of scope. Deployed to Heroku (via `server/` as the app
root); for local testing use `heroku local`. Never commit secrets (`.env`).

## Layout

```text
server/
├── AGENTS.md             # this file
├── Procfile              # web: uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
├── .python-version       # python-3.14.3 (Heroku-supported)
├── .env.example          # template env vars (committed); copy to .env locally
├── .gitignore            # .env, .venv/, __pycache__/, *.pyc, .pytest_cache/
├── requirements.txt      # fastapi, uvicorn[standard], httpx, pydantic-settings
├── requirements-dev.txt  # pytest, pytest-asyncio, respx
├── pytest.ini            # asyncio_mode=auto, testpaths=tests
├── app/
│   ├── __init__.py
│   ├── main.py           # create_app() factory + lifespan (shared AsyncClient, limiters), CORS, routers
│   ├── config.py         # pydantic-settings Settings, loaded from server/.env (absolute path)
│   ├── schemas.py        # normalized request/response models
│   ├── clients/
│   │   ├── rate_limit.py # asyncio.Lock + monotonic clock min-interval limiter
│   │   ├── acoustid.py   # POST https://api.acoustid.org/v2/lookup (form-encoded)
│   │   ├── musicbrainz.py # GET https://musicbrainz.org/ws/2/recording/{mbid}
│   │   └── coverart.py   # GET https://coverartarchive.org/{kind}/{mbid}/front-{size}.jpg (streamed)
│   └── routers/
│       ├── health.py     # GET /health
│       ├── acoustid.py   # POST /api/v1/acoustid/lookup
│       ├── musicbrainz.py # GET /api/v1/musicbrainz/recording/{mbid}
│       └── coverart.py   # GET /api/v1/coverart/release/{mbid}, GET /api/v1/coverart/release-group/{mbid}
└── tests/                # pytest, mocked HTTP via respx (no network, no live keys)
```

## Env vars

| Name | Required for | Default |
| --- | --- | --- |
| `ACOUSTID_API_KEY` | `POST /api/v1/acoustid/lookup` | `""` (endpoint returns 503 until set) |
| `MUSICBRAINZ_USER_AGENT` | `GET /api/v1/musicbrainz/recording/{mbid}` and both coverart endpoints | `""` (endpoint returns 503 until set) |
| `ALLOWED_ORIGINS` | CORS (optional; comma-separated) | `*` |
| `UPSTREAM_TIMEOUT_SECONDS` | upstream timeout (AcoustID / MusicBrainz) | `10` |
| `COVER_ART_TIMEOUT_SECONDS` | Cover Art Archive timeout (incl. `307` redirect to archive.org) | `25` |
| `ACOUSTID_MIN_INTERVAL_SECONDS` | AcoustID rate limit (~3 req/s guideline) | `0.34` |
| `MUSICBRAINZ_MIN_INTERVAL_SECONDS` | MusicBrainz rate limit (1 req/s) | `1.1` |
| `COVER_ART_MIN_INTERVAL_SECONDS` | Cover Art Archive rate limit | `1.0` |
| `COVER_ART_MAX_BYTES` | Cover Art Archive max response size | `5242880` (5 MiB) |

Config is **required-on-use, not on boot**: the app boots and `/health` works with
no secrets. Calling an endpoint whose key/user-agent is unset returns 503 with a
generic detail (never leak the secret value). See `.env.example`.

## Routes & normalized shapes

### `GET /health`

```json
{ "status": "ok" }
```

### `POST /api/v1/acoustid/lookup`

Request: `{ "fingerprint": "<base64 chromaprint string>", "duration": 215.4 }`
(upstream duration is rounded to an integer, half-up). Upstream fractional
recording durations (e.g. `637.333`) are likewise rounded to int seconds.

Response:

```json
{
  "results": [
    {
      "id": "acoustid-result-uuid",
      "score": 0.98,
      "recordings": [
        { "id": "musicbrainz-recording-mbid", "title": "Track Title", "artists": ["Artist Name"], "duration": 215 }
      ]
    }
  ]
}
```

### `GET /api/v1/musicbrainz/recording/{mbid}`

`mbid` must be a UUID (invalid values get 422). Sends the configured
`User-Agent` header plus `fmt=json` and `inc=artists+releases+release-groups` upstream.

Response (`album` is `null` when the recording has no releases, and is
otherwise the earliest-dated Official release from upstream `releases` —
releases whose `status` is a string equal to `"official"` case-insensitively
(with surrounding whitespace ignored), picking the earliest non-empty `date`
(missing/empty/non-string dates sort last) with original list order as the
tie-breaker, and falling back to the first valid release entry (skipping
non-dict entries) when no Official release exists — `album` stays `null`
when there is no valid entry; `album.date` is `null` when the selected release
has no date; `album.releaseGroupId` is the `id` of the selected release's
embedded `release-group`, or `null` when absent; `durationMs` is `null` when
upstream has no `length`):

```json
{
  "id": "musicbrainz-recording-mbid",
  "title": "Track Title",
  "artists": ["Artist Name"],
  "artistCredit": "Artist Name",
  "durationMs": 215000,
  "album": { "releaseId": "musicbrainz-release-mbid", "releaseGroupId": "musicbrainz-release-group-mbid", "title": "Album Title", "date": "2020-01-01" }
}
```

### `GET /api/v1/coverart/release/{mbid}` and `GET /api/v1/coverart/release-group/{mbid}`

`mbid` must be a UUID (invalid values get 422). Optional `size` query param
must be `250`, `500`, or `1200` (default `500`; invalid values get 422).
Requires `MUSICBRAINZ_USER_AGENT` (503 when unset, before any limiter/upstream
call) and is rate-limited by `cover_art_limiter`. Proxies the Cover Art Archive
`front-{size}.jpg` image upstream (following its 307 redirects to archive.org),
verifying the final response is an image within `cover_art_max_bytes`.

Response: raw image bytes with the upstream image `Content-Type` and
`Cache-Control: public, max-age=86400`. Upstream 404 (no front cover for that
MBID) maps to 404 with generic detail — this is an expected outcome clients
treat as "no artwork", not a server error.

There are no other endpoints: no combined `/identify` and no MusicBrainz
release lookup.

## Rate limits

In-process async limiters (an `asyncio.Lock` held across the wait, monotonic
clock) enforce the minimum intervals above; the first call is immediate.
The Procfile runs a **single Uvicorn worker on purpose** so the in-process
limiter stays accurate. Scaling past one worker/dyno later requires a shared
limiter (e.g. Redis).

## Error mapping

All errors use FastAPI's `{"detail": "..."}` shape with generic messages — no
upstream body, API key, or user-agent is ever leaked.

| Condition | Status |
| --- | --- |
| Missing required config for the endpoint | 503 |
| Upstream Cover Art Archive 404 (no front cover) | 404 (passthrough, generic detail) |
| Upstream 429 / 503 | 429 / 503 (`Retry-After` header preserved when upstream sends one) |
| Upstream timeout (`httpx.TimeoutException`) | 504 |
| Other upstream HTTP errors / 4xx / 5xx / non-`ok` AcoustID status | 502 |
| Invalid input (blank fingerprint, `duration <= 0`, non-UUID MBID, invalid coverart `size`) | 422 |

## Local run

```bash
cd server
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env   # fill in ACOUSTID_API_KEY / MUSICBRAINZ_USER_AGENT as needed
heroku local
```

`heroku local` (foreman) needs `.venv/bin` on PATH — either activate the venv
as above or run with `PATH="$PWD/.venv/bin:$PATH" heroku local`. Device testing
from a physical iOS/Android device needs the machine's LAN IP or a tunnel
instead of `localhost`.

## Tests

```bash
cd server
.venv/bin/pytest
```

Tests mock upstream HTTP with `respx`; they need no network and no live keys.
`server/pytest.ini` sets `asyncio_mode=auto` and `testpaths=tests`.

## Deploy

```bash
git subtree push --prefix server heroku main
```

## Rules

- Never commit `.env` or any secret; `.env.example` holds placeholders only.
- Keep endpoints separate (no `/identify`); keep normalized response shapes stable.
- Keep `src/`, `modules/`, and the mobile app untouched from this directory;
  client-side fingerprint fetching (FP-3.1) is a separate task.
