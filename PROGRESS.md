# PROGRESS

Detailed progress tracker mirroring [TODO.md](./TODO.md).

## Status & Evidence Policy

- **Statuses:** `not started` | `in progress` | `done`
- **Done rule:** A task may only be marked `done` when accompanied by verifiable evidence (commit/PR, file path, test command output, or manual verification note).
- **Updated:** 2026-12-24

---

## Track Fingerprinting

| ID | Task | Status | Evidence / Notes |
| --- | --- | --- | --- |
| FP-1.1 | Implement Chromaprint native bridge (iOS) | done | Merged in PR #6 (`3890274`). Files: `modules/fingerprint-module/FingerprintModule.podspec`, `modules/fingerprint-module/ios/FingerprintModule.swift`, `modules/fingerprint-module/ios/ChromaprintBridge.{h,mm}` (all confirmed present on disk 2026-12-23). Originally verified via `handleChromaprintTest` in `src/lib/importAudio.ts` (removed in FP-3.4); `GetFingerprint` is now called in `src/lib/identifyTrack.ts` (line 112). |
| FP-1.2 | Implement Chromaprint native bridge (Android) | done | Merged in PR #6 (`3890274`). Files: `modules/fingerprint-module/android/build.gradle`, `android/src/main/cpp/{CMakeLists.txt,chromaprint_jni.cpp}`, `FingerprintModule.kt`, `FingerprintGenerator.kt`, `ChromaprintNative.kt` under `modules/fingerprint-module/android/src/main/java/expo/modules/fingerprintmodule/` (all confirmed present on disk 2026-12-23). |
| FP-2.1 | Scaffold FastAPI server & Heroku config (`server/`) | done | Created `server/Procfile`, `server/requirements.txt`, `server/requirements-dev.txt`, `server/.env.example`, `server/.gitignore`, `server/app/main.py` (`create_app()` factory + lifespan, `app = create_app()`), `GET /health`, plus `server/pytest.ini` (`asyncio_mode=auto`, `testpaths=tests`). Python pinned to `python-3.14.3` in `server/.python-version`: `python3 -m venv server/.venv` + pip installs verified on local Python 3.14.3 (fastapi==0.168.4, uvicorn==0.58.0, httpx==0.29.0, pydantic-settings==2.16.4). `cd server && ./.venv/bin/pytest -q` → 25 passed (24 initially; +1 regression test in FP-2.7, warning-free). `heroku local` smoke (`.venv/bin` on PATH): `GET /health` → `{"status":"ok"}`, `GET /docs` → 200. Python 3.14 Heroku support verified against the Heroku Dev Center python-support page on 2026-12-23 (3.14 listed as Supported). |
| FP-2.2 | Add env config & gitignore rules for secrets | done | `server/app/config.py` (`Settings`, pydantic-settings, env loaded from absolute `server/.env` path derived from `__file__`). Required-on-use semantics: the app boots and `/health` works with no secrets; an endpoint missing its key/user-agent returns 503 with generic detail and no upstream call (covered by `test_missing_api_key_returns_503` and `test_missing_user_agent_returns_503` in the 25-test pytest run). `server/.gitignore` contains `.env`, `.venv/`, `__pycache__/`, `*.pyc`, `.pytest_cache/`; verified with `git check-ignore -v server/.env server/.venv`. |
| FP-2.3 | Implement async rate limiter | done | `server/app/clients/rate_limit.py` (`asyncio.Lock` held across the wait, monotonic clock, first call immediate, interval <= 0 means no wait). `server/tests/test_rate_limit.py` passed in the 25-test run: sequential and concurrent acquires at 0.05s interval take >= expected elapsed; zero-interval acquires do not wait. Defaults wired in `Settings`: AcoustID 0.34s (~3 req/s), MusicBrainz 1.1s (1 req/s), single worker via `server/Procfile`. |
| FP-2.4 | Implement AcoustID proxy client & normalized route | done | `POST /api/v1/acoustid/lookup` (`server/app/clients/acoustid.py`, `server/app/routers/acoustid.py`): form-encoded POST to `https://api.acoustid.org/v2/lookup` with integer-rounded (half-up) duration and `meta=recordings`; validation rejects empty/whitespace fingerprint and `duration <= 0` (422); error mapping 429 (Retry-After preserved) / 504 timeout / 502 other. Mocked pytest pass (part of 25 tests, `server/tests/test_acoustid.py`: form encoding + captured request assertions, normalization incl. missing artists/title and fractional duration rounding, 429/500/timeout/non-`ok` mapping, missing key → 503 with no upstream call); `heroku local` `/health` OK. Live smoke subsequently passed in FP-2.7 (2026-12-24). |
| FP-2.5 | Implement MusicBrainz recording proxy client & normalized route | done | `GET /api/v1/musicbrainz/recording/{mbid}` (`server/app/clients/musicbrainz.py`, `server/app/routers/musicbrainz.py`): UUID-typed path param (422 on invalid), sends `User-Agent`, `fmt=json`, `inc="artists releases"` (URL-encoded as `inc=artists+releases`); normalized response with `artistCredit`, `durationMs` (null when absent), `album` (null when no releases); error mapping 429 (Retry-After preserved) / 504 timeout / 502 other. Mocked pytest pass (part of 25 tests, `server/tests/test_musicbrainz.py`: header/param assertions via captured request, normalization incl. null album and missing length, 429/500/timeout mapping, missing user-agent → 503 with no upstream call); `heroku local` `/health` OK. Live smoke subsequently passed in FP-2.7 (2026-12-24). |
| FP-2.6 | Update `server/AGENTS.md` and root `AGENTS.md` | done | `server/AGENTS.md` placeholder replaced (purpose, layout, env var table, routes + normalized shapes, rate limits + single-worker caveat, error mapping, local run incl. `.venv/bin` on PATH for foreman and LAN/tunnel note for device testing, tests, `git subtree push --prefix server heroku main` deploy, secrets rule). Root `AGENTS.md` Directory Guide links `server/AGENTS.md` and progress status vocabulary updated to `(not started, in progress, done)`. |
| FP-2.7 | Live smoke AcoustID + MusicBrainz via heroku local with populated server/.env | done | First smoke 2026-12-24: health 200 + MusicBrainz proxy 200, AcoustID proxy 502 (diagnosed: configured key invalid at the time, later replaced by owner — new key valid, no values recorded; fractional-duration root cause below also fixed). Root cause 2: upstream AcoustID returns fractional recording durations (637.333); AcoustIdRecording.duration is int, so normalization raised pydantic ValidationError -> generic 502 (mocked tests used int durations). Fix: server/app/clients/acoustid.py coerces numeric durations via int(round(...)); same defensive coercion for MusicBrainz length->durationMs. Regression test test_fractional_recording_duration_rounds_to_int (637.333 -> 200, duration 637); pytest -> 25 passed. Post-fix live smoke (heroku local port 5006): GET /health 200 {"status":"ok"}; proxy POST /api/v1/acoustid/lookup (docs-example fingerprint, duration 641) -> 200, score 1.0, recording duration int 637; real MBID via direct MB search -> proxy GET recording -> 200 normalized (initial 502s were upstream busy, succeeded on retry). Uvicorn listener killed by PID; port 5006 verified free. |
| FP-3.1 | Configure API base URL & local dev networking | done | Root `.env.example` created documenting `EXPO_PUBLIC_API_BASE_URL=http://localhost:5000`, copy to `.env.local`, simulator/emulator vs physical-device (HTTPS tunnel, no ATS/cleartext exceptions committed in `app.json`), unset = skip fingerprinting but import works, restart Metro after changing. `.env.example` does not match gitignored `.env*.local`. |
| FP-3.2 | Create typed backend proxy API client (`src/lib/fingerprintApi.ts`) | done | `src/lib/fingerprintApi.ts`: types mirroring `server/app/schemas.py`; `lookupAcoustId`/`getMusicBrainzRecording`; `AbortController` timeout (15s default, caller-signal composed); typed `ApiResult<T>` (`not-configured` without fetch when base URL unset, `timeout`, `aborted`, `network`, `http` with `Retry-After` on 429 + FastAPI `detail` message); no retries. `npx tsc --noEmit` passes. |
| FP-3.3 | Create track identification & merge helper (`src/lib/identifyTrack.ts`) | done | `src/lib/identifyTrack.ts`: `FingerprintModule.GetFingerprint(uri, 0)` → AcoustID → highest-scoring recording with `score >= 0.85` (`ACOUSTID_MATCH_THRESHOLD`) → MusicBrainz when UUID (AcoustID fallback otherwise); fill-missing-only patch (`Title` only when `!hasEmbeddedTitle`); returns `RecordingId`/`ReleaseId`/`FingerprintHash`; never throws, no store writes. |
| FP-3.4 | Wire background fingerprinting, schema IDs, and album key fix into `src/lib/importAudio.ts` | done | `RecordingId`/`ReleaseId`/`FingerprintHash` (default `""`) added to `src/lib/schema.ts` `tracks` and `SongMetadata` in `src/lib/musicStore.ts`. New `src/lib/buildAlbumId.ts` (moved normalization/hash, stray `console.log` removed) and sequential `src/lib/fingerprintQueue.ts` (concurrency 1, dedup, fresh-row fill-missing-only writes, album linking). `src/lib/importAudio.ts`: `handleChromaprintTest` removed, albums upsert writes `Title` (`BUG-2`), track row gains ID/hash columns, enqueues identification after insert without awaiting. |
| FP-3.5 | End-to-end import smoke test (iOS and/or Android) | in progress | iOS dev build verified 2026-12-24: `npx expo run:ios` built, installed (bundle `com.anonymous.MyMusicPlayer`), and launched on iPhone 16e simulator; app ran and TinyBase/MMKV loaded its existing store. Interactive import smoke NOT performed (DocumentPicker UI not automatable in this environment) — still pending manual device check: matched fill-missing-only, preserved embedded tags, `< 0.85`/unmatched no-op, offline import fallback against `heroku local`. Android: `npx expo run:android` → BUILD SUCCESSFUL on Pixel_10 emulator, APK installed and app opened via dev client 2026-12-24 (Metro/emulator then shut down). |
| FP-4.1 | Finalize TagLib scope & vendor upstream source | not started | Deferred by user decision 2026-12-24 (Stage 3/TagLib deferred). Open decision remains: extend `modules/metadata-module/` (write-only into metadata module vs separate module still open when resumed); write-only vs unified read+write. |
| FP-4.2 | Implement iOS TagLib native bridge | not started | Deferred (Stage 3 deferred by user decision 2026-12-24). |
| FP-4.3 | Implement Android TagLib native bridge | not started | Deferred (Stage 3 deferred by user decision 2026-12-24). |
| FP-4.4 | Expose JS `writeMetadata` API & wire non-fatal write-back | not started | Deferred (Stage 3 deferred by user decision 2026-12-24). |
| FP-4.5 | Rebuild dev clients & round-trip verify TagLib (iOS + Android) | not started | Deferred (Stage 3 deferred by user decision 2026-12-24). |
| FP-5.1 | Full verification pass & edge cases | in progress | Partial: `cd server && ./.venv/bin/pytest -q` → 25 passed; `npx tsc --noEmit` → exit 0; `npx expo lint` → exit 0 clean (orchestrator removed the pre-existing unused `Alert` import in `src/lib/importAudio.ts` and re-ran; all re-verified by orchestrator after the fix round). iOS and Android dev builds/installs/launches succeeded (see FP-3.5). Final verification pending (batch rate-limit / offline / `429`/`503`/`504` spot-checks not yet done on device; FP-2.7 live smoke done post-fix). |
| FP-5.2 | Update docs & trackers | in progress | `src/lib/AGENTS.md` updated (schema columns, new modules, import pipeline, albums `Title` fix; stale `AlbumName` note replaced). `TODO.md` and `PROGRESS.md` reviewed and cleaned up 2026-12-24 (stale evidence notes, test counts, and `Up Next` mirroring updated). Final close-out pending FP-3.5 and FP-5.1 completion. |

## Up Next

| ID | Task | Status | Evidence / Notes |
| --- | --- | --- | --- |
| Q-1.1 | Instant track-change queue (iOS) | not started | — |
| Q-1.2 | Instant track-change queue (Android) | not started | — |
| BG-1.1 | Background playback | not started | — |
| OS-1.1 | Handle OS interruption | not started | — |
| LIB-1.1 | Album list view | not started | `AlbumName` vs `Title` mismatch on `albums` rows was tracked as `BUG-2`; the `AlbumName`→`Title` fix landed in FP-3.4. |
| UI-1.1 | Shuffle toggle | not started | — |
| UI-1.2 | Loop toggle | not started | — |
| ACC-1.1 | Account management | not started | — |
| SYNC-1.1 | File syncing (Cloudflare R2) | not started | — |

## Bugs & Issues

| ID | Issue | Status | Evidence / Notes |
| --- | --- | --- | --- |
| BUG-1 | Duplicate files on import | not started | — |
| BUG-2 | Album row writes `AlbumName` instead of `Title` on import | done | Fixed in FP-3.4: `src/lib/importAudio.ts` albums upsert now writes `Title: metadata.AlbumName ?? ""` matching `src/lib/schema.ts`; `fingerprintQueue.ts` album creation also writes `Title`. |

## Tech Debt & Ideas

| ID | Item | Status | Evidence / Notes |
| --- | --- | --- | --- |
| TD-1 | Replace current RN entry point | not started | — |
| TD-2 | Track search | not started | — |
| TD-3 | File import over the network | not started | — |
| TD-4 | Re-fingerprint existing files | not started | — |
