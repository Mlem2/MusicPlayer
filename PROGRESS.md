# PROGRESS

Detailed progress tracker mirroring [TODO.md](./TODO.md).

## Status & Evidence Policy

- **Statuses:** `not started` | `in progress` | `done`
- **Done rule:** A task may only be marked `done` when accompanied by verifiable evidence (commit/PR, file path, test command output, or manual verification note).
- **Updated:** 2026-12-23

---

## Track Fingerprinting

| ID | Task | Status | Evidence / Notes |
| --- | --- | --- | --- |
| FP-1.1 | Implement Chromaprint native bridge (iOS) | done | Merged in PR #6 (`3890274`). Files: `modules/fingerprint-module/FingerprintModule.podspec`, `modules/fingerprint-module/ios/FingerprintModule.swift`, `modules/fingerprint-module/ios/ChromaprintBridge.{h,mm}` (all confirmed present on disk 2026-12-23). Verified via `GetFingerprint` dev call in `src/lib/importAudio.ts` (line 168). |
| FP-1.2 | Implement Chromaprint native bridge (Android) | done | Merged in PR #6 (`3890274`). Files: `modules/fingerprint-module/android/build.gradle`, `android/src/main/cpp/{CMakeLists.txt,chromaprint_jni.cpp}`, `FingerprintModule.kt`, `FingerprintGenerator.kt`, `ChromaprintNative.kt` under `modules/fingerprint-module/android/src/main/java/expo/modules/fingerprintmodule/` (all confirmed present on disk 2026-12-23). |
| FP-2.1 | Scaffold FastAPI server & Heroku config (`server/`) | done | Created `server/Procfile`, `server/requirements.txt`, `server/requirements-dev.txt`, `server/.env.example`, `server/.gitignore`, `server/app/main.py` (`create_app()` factory + lifespan, `app = create_app()`), `GET /health`, plus `server/pytest.ini` (`asyncio_mode=auto`, `testpaths=tests`). Python pinned to `python-3.14.3` in `server/.python-version`: `python3 -m venv server/.venv` + pip installs verified on local Python 3.14.3 (fastapi==0.168.4, uvicorn==0.58.0, httpx==0.29.0, pydantic-settings==2.16.4). `cd server && ./.venv/bin/pytest -q` → 24 passed (warning-free). `heroku local` smoke (`.venv/bin` on PATH): `GET /health` → `{"status":"ok"}`, `GET /docs` → 200. Python 3.14 Heroku support verified against the Heroku Dev Center python-support page on 2026-12-23 (3.14 listed as Supported). |
| FP-2.2 | Add env config & gitignore rules for secrets | done | `server/app/config.py` (`Settings`, pydantic-settings, env loaded from absolute `server/.env` path derived from `__file__`). Required-on-use semantics: the app boots and `/health` works with no secrets; an endpoint missing its key/user-agent returns 503 with generic detail and no upstream call (covered by `test_missing_api_key_returns_503` and `test_missing_user_agent_returns_503` in the 24-test pytest run). `server/.gitignore` contains `.env`, `.venv/`, `__pycache__/`, `*.pyc`, `.pytest_cache/`; verified with `git check-ignore -v server/.env server/.venv`. |
| FP-2.3 | Implement async rate limiter | done | `server/app/clients/rate_limit.py` (`asyncio.Lock` held across the wait, monotonic clock, first call immediate, interval <= 0 means no wait). `server/tests/test_rate_limit.py` passed in the 24-test run: sequential and concurrent acquires at 0.05s interval take >= expected elapsed; zero-interval acquires do not wait. Defaults wired in `Settings`: AcoustID 0.34s (~3 req/s), MusicBrainz 1.1s (1 req/s), single worker via `server/Procfile`. |
| FP-2.4 | Implement AcoustID proxy client & normalized route | done | `POST /api/v1/acoustid/lookup` (`server/app/clients/acoustid.py`, `server/app/routers/acoustid.py`): form-encoded POST to `https://api.acoustid.org/v2/lookup` with integer-rounded (half-up) duration and `meta=recordings`; validation rejects empty/whitespace fingerprint and `duration <= 0` (422); error mapping 429 (Retry-After preserved) / 504 timeout / 502 other. Mocked pytest pass (part of 24 tests, `server/tests/test_acoustid.py`: form encoding + captured request assertions, normalization incl. missing artists/title, 429/500/timeout/non-`ok` mapping, missing key → 503 with no upstream call); `heroku local` `/health` OK. Live smoke NOT run: no real keys in environment (presence checked only, never printed; no `server/.env` present) — live smoke pending populated `server/.env`. |
| FP-2.5 | Implement MusicBrainz recording proxy client & normalized route | done | `GET /api/v1/musicbrainz/recording/{mbid}` (`server/app/clients/musicbrainz.py`, `server/app/routers/musicbrainz.py`): UUID-typed path param (422 on invalid), sends `User-Agent`, `fmt=json`, `inc=artists+releases`; normalized response with `artistCredit`, `durationMs` (null when absent), `album` (null when no releases); error mapping 429 (Retry-After preserved) / 504 timeout / 502 other. Mocked pytest pass (part of 24 tests, `server/tests/test_musicbrainz.py`: header/param assertions via captured request, normalization incl. null album and missing length, 429/500/timeout mapping, missing user-agent → 503 with no upstream call); `heroku local` `/health` OK. Live smoke NOT run: no real keys in environment (presence checked only, never printed; no `server/.env` present) — live smoke pending populated `server/.env`. |
| FP-2.6 | Update `server/AGENTS.md` and root `AGENTS.md` | done | `server/AGENTS.md` placeholder replaced (purpose, layout, env var table, routes + normalized shapes, rate limits + single-worker caveat, error mapping, local run incl. `.venv/bin` on PATH for foreman and LAN/tunnel note for device testing, tests, `git subtree push --prefix server heroku main` deploy, secrets rule). Root `AGENTS.md` Directory Guide links `server/AGENTS.md` and progress status vocabulary updated to `(not started, in progress, done)`. |
| FP-2.7 | Live smoke AcoustID + MusicBrainz via heroku local with populated server/.env | not started | Blocked: no real keys in environment; both routes only exercised via respx mocks (24-test run), live curl pending .env. |
| FP-3.1 | Implement client-side fingerprint lookup & metadata fetch | not started | Replace `handleChromaprintTest` in `src/lib/importAudio.ts` with backend API calls. |
| FP-4.1 | Implement TagLib integration | not started | — |

## Up Next

| ID | Task | Status | Evidence / Notes |
| --- | --- | --- | --- |
| Q-1.1 | Instant track-change queue (iOS) | not started | — |
| Q-1.2 | Instant track-change queue (Android) | not started | — |
| LIB-1.1 | Album list view | not started | Note: `src/lib/importAudio.ts` currently writes `AlbumName` on `albums` rows while `src/lib/schema.ts` defines `Title` — reconcile when implementing. |
| UI-1.1 | Shuffle toggle | not started | — |
| UI-1.2 | Loop toggle | not started | — |
| ACC-1.1 | Account management | not started | — |
| SYNC-1.1 | File syncing (Cloudflare R2) | not started | — |

## Bugs & Issues

| ID | Issue | Status | Evidence / Notes |
| --- | --- | --- | --- |
| BUG-1 | Duplicate files on import | not started | — |

## Tech Debt & Ideas

| ID | Item | Status | Evidence / Notes |
| --- | --- | --- | --- |
| TD-1 | Replace current RN entry point | not started | — |
| TD-2 | Track search | not started | — |
| TD-3 | File import over the network | not started | — |
| TD-4 | Re-fingerprint existing files | not started | — |
