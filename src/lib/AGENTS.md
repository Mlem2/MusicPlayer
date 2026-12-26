# `src/lib/` — Persisted Store, Schema & Import Pipeline

Manages the TinyBase + MMKV persisted library, local file/artwork storage, and the audio import pipeline. Keep ephemeral playback/queue state out of this directory (see [../stateStore/AGENTS.md](../stateStore/AGENTS.md)).

## Files

### `schema.ts` (`schema`)
TinyBase `TablesSchema` defining two tables:
- `tracks`: `Title` (string), `Artist` (string, default `""`), `AlbumName` (string, default `""`), `AlbumId` (string, default `""`), `Artwork` (string, default `""`), `File` (string), `RecordingId` (string, default `""`), `ReleaseId` (string, default `""`), `FingerprintHash` (string, default `""`).
- `albums`: `Title` (string, default `""`), `Artist` (string, default `""`), `Artwork` (string, default `""`).

### `musicStore.ts`
- Constants: `STORE_ID = "music"`, `SONGS_TABLE_ID = "tracks"`, `ALBUMS_TABLE_ID = "albums"`.
- Types: `SongMetadata`, `AlbumMetadata`.
- Creates `musicStore` (`createStore().setTablesSchema(schema)`) and binds a MMKV persister (`createReactNativeMmkvPersister`).
- **`initMusicStore()`** — Memoized async initializer (`initialization` promise) that calls `musicPersister.load()` then `musicPersister.startAutoSave()`. Safe to call repeatedly across screens/pipelines.
- **`resolveTrackUri(file: string)`** — Returns `file` unchanged if it starts with `"file://"` or `"/"`; otherwise resolves it relative to `Paths.document` via `new File(Paths.document, file).uri`. Imported tracks store relative paths (`imports/<file>`) so sandbox container UUID changes on iOS updates do not break stored references.

### `StoreProvider.tsx` (`Store`)
Renderless component mounted inside TinyBase's `<Provider>` in `src/app/_layout.tsx`. Registers `musicStore` under `STORE_ID` via `useCreateStore` + `useProvideStore` and invokes `initMusicStore()`.

### `artwork.ts` (`storeArtwork`, `storeArtworkBytes`)
- Ensures `Documents/imports/artwork` exists via `expo-file-system` (`Directory`, `Paths.document`).
- `storeArtwork`: returns `""` without creating a file/directory when `artworkBase64` is empty/whitespace-only; otherwise sniffs PNG (`base64.startsWith("iVBOR")`) vs JPEG fallback and writes `<albumId>.png` / `<albumId>.jpeg` with `encoding: "base64"`, returning `file.uri`.
- `storeArtworkBytes(bytes, contentType, key)`: returns `""` for empty bytes; detects extension from magic bytes (JPEG `FF D8 FF` → `.jpeg`, PNG `89 50 4E 47` → `.png`, WebP `RIFF....WEBP` → `.webp`), else from `contentType` (`image/png`/`image/webp`/`image/gif`/`image/jpeg`), else `.jpeg` fallback; writes via `new File(artworkDir, key+ext).write(bytes)` and returns the absolute `file.uri`.

### `importAudio.ts` (`pickAudioFiles`, `ImportResult`)
Multi-file import pipeline:
1. Calls `initMusicStore()`.
2. Opens `DocumentPicker.getDocumentAsync` for `audio/mpeg`, `audio/mp4`, `audio/x-m4a`, `audio/aac`, `audio/wav`, `audio/x-wav` (`multiple: true`, `copyToCacheDirectory: true`).
3. Filters by `ALLOWED_EXTENSIONS` (`.mp3`, `.m4a`, `.aac`, `.wav`); unsupported extensions increment `skipped`.
4. Copies each file into `Documents/imports/<timestamp>-<index>-<sanitizedName><ext>`.
5. Calls `MetadataModule.getMetadata(destination.uri)`.
6. Computes `albumId` via `buildAlbumId({ Artist, Album })` from `buildAlbumId.ts`: requires both `Artist` and `Album` non-empty, normalizes (`NFC`, trim, lowercase, collapse whitespace), and hashes `Artist + Album` with SHA-256 (`expo-crypto`).
7. Upserts the album row in `ALBUMS_TABLE_ID` writing `Title` (not `AlbumName`) and persisting artwork via `storeArtwork` only when `metadata.Artwork?.trim()` is non-empty and the album has no artwork yet (otherwise track/album `Artwork` stays `""`, never a 0-byte file), then inserts a UUID track row (`Crypto.randomUUID()`) into `SONGS_TABLE_ID` with `File: "imports/<fileName>"` and empty `RecordingId`/`ReleaseId`/`FingerprintHash`. `Title` falls back to the filename-derived `baseName` when no embedded title exists.
8. After inserting the row, enqueues background identification via `enqueueTrackIdentification` (not awaited) with `hasEmbeddedTitle`/`fallbackTitle` so filename-fallback titles remain fillable; import itself never blocks on fingerprinting/network.
9. Returns `{ canceled, imported, skipped, failed }`.

### `buildAlbumId.ts` (`buildAlbumId`)
- SHA-256 album key over normalized `Artist + Album` (`NFC`/trim/lowercase/collapsed whitespace); returns `""` when either part is empty or whitespace-only (hash input unchanged otherwise).

### `fingerprintApi.ts` (`lookupAcoustId`, `getMusicBrainzRecording`, `fetchCoverArt`, `isFingerprintApiConfigured`)
- Typed client for the `server/` proxy mirroring `server/app/schemas.py` (`AcoustIdLookupRequest`/`Response`, `MusicBrainzRecording` — `MusicBrainzAlbum` now includes optional `releaseGroupId`). Base URL from `EXPO_PUBLIC_API_BASE_URL` (see root `.env.example`); unset = `not-configured` without fetch.
- `fetch` with `AbortController` timeout (default 15s) and typed `ApiResult<T>` errors (`not-configured`/`timeout`/`aborted`/`network`/`http`, with `Retry-After` parsed on 429 as seconds or HTTP-date). No automatic retries.
- `fetchCoverArt(kind, mbid, opts?)` (binary; does not route through `request()`'s JSON parsing): same abort/timeout/not-configured semantics; HTTP 404 → `{ ok: true, data: null }` (checked before generic error handling), other non-ok → `http` error with 429 `Retry-After` + `detail` message, ok with non-`image/*` `Content-Type` → `http` error, ok image → `{ bytes: Uint8Array, contentType }`.

### `identifyTrack.ts` (`identifyTrack`, `ACOUSTID_MATCH_THRESHOLD`)
- Pure-ish helper (fingerprint + HTTP only, never throws for expected failures — native result is null-guarded — and no store writes): returns early with `error.kind === "not-configured"` before any native fingerprinting when the API base URL is unset (so no `FingerprintHash` is persisted while unconfigured); otherwise `FingerprintModule.GetFingerprint(fileUri, 0)` → AcoustID lookup → highest-scoring recording with finite `score >= 0.85` → MusicBrainz recording when the AcoustID id is a UUID (AcoustID-only fallback otherwise).
- Builds a fill-missing-only patch (`Artist`/`AlbumName` only when currently empty; `Title` only when `!hasEmbeddedTitle`) and returns `fingerprintHash`, `recordingId`, `releaseId`, `releaseGroupId`, `matched`, `score?` (`releaseGroupId` threaded from `MusicBrainzAlbum.releaseGroupId`; `""` on no-match/AcoustID-only candidates). Failures surface as `error` (`kind`: `fingerprint`/`invalid-fingerprint`/API kind, plus `status`/`message`) instead of silently returning a bare no-match; a failed MusicBrainz lookup with AcoustID fallback sets `warning`.

### `fingerprintQueue.ts` (`enqueueTrackIdentification`)
- Sequential (concurrency 1) in-memory background worker with queued/in-flight `trackId` dedup; synchronous enqueue, never throws to caller.
- Per job: reads the TinyBase row, resolves the file URI, runs `identifyTrack`, then **re-reads the fresh row** (returns without writes if it vanished) and bases all patch checks on it. Persists `FingerprintHash` even without a match, applies fill-missing-only `Artist`/`AlbumName`/`Title` (title only when no embedded title and fresh title is empty or still the filename fallback), fills empty `RecordingId`/`ReleaseId`, and links/creates the album (`Title`/`Artist`/`Artwork`) when effective `Artist`+`AlbumName` become known — re-checking track existence before setting `AlbumId`, and filling missing album/track artwork from whichever side has it. `error` (except `not-configured`) and `warning` outcomes are `console.warn`ed with the trackId; unexpected failures likewise, and the queue continues.
- **Artwork fetching (FP-6)**: after the album-resolution block and before the TagLib write-back (so its active-playback early return cannot skip artwork), the queue re-reads the fresh track row (returns if gone). If track `Artwork` is empty and the effective album row has artwork, it reuses it on the track (plus `usePlayerStore.updateCurrentTrackArtwork`) with no network fetch. Otherwise, with a valid-UUID effective release ID (`fresh.ReleaseId` or `outcome.releaseId`), it fetches `release` front-500 via `fetchCoverArt`; any definitive release 404 records the release in the module-level in-memory `missingCoverArtReleaseIds` set (even when the group fallback then succeeds), and a release already in that set skips the release fetch and goes straight to the group fallback. The group fallback uses `outcome.releaseGroupId` only when the fetched release is `outcome.releaseId` (pairing), unless that group is in `missingCoverArtReleaseGroupIds`; a group 404 records the group in its set. Only definitive 404 outcomes populate the missing sets (never errors/timeouts); fetch errors are `console.warn`ed with trackId/kind/status/message and stop (no group fallback on errors). After a successful fetch, a pre-write decision table re-reads the track row (bails if gone) and the album row: (1) album row has artwork → reuse it on the track if still empty (plus player sync), never call `storeArtworkBytes`; (2) album artwork empty/missing but track has artwork → fill the album row from the track if it exists, never call `storeArtworkBytes`; (3) only when track artwork is empty and album artwork is empty or the album row is missing does it call `storeArtworkBytes(bytes, contentType, effectiveAlbumId || effectiveReleaseId || trackId)`. The check sits immediately before that call because `storeArtworkBytes` performs `File.write` synchronously with no internal await before it, so the decision and the write are adjacent. Fetched bytes are then persisted only after fresh re-reads: track `Artwork` set (and player synced) only if the track still exists and its artwork is still empty, and album `Artwork` set only if the album row exists and is still empty (never `setCell` a missing album row). The whole step is wrapped: failures `console.warn` with trackId, never rethrown, and embedded/non-empty artwork is never overwritten. Legacy tracks with pre-existing 0-byte artwork rows are deliberately untouched (no backfill/migration).
- **TagLib write-back (FP-4)**: fields written to TinyBase in the fill-missing-only branches above are also accumulated into a `writePatch: MetadataWritePatch` (only fields newly filled — embedded tags are never overwritten). After all TinyBase updates, if non-empty: re-check the track still exists, apply the active-playback guard (`usePlayerStore.getState()` `currentTrack?.id`/`pendingTrackId` === trackId → `console.warn` skip), then `await MetadataModule.writeMetadata(fileUri, writePatch)` (using the already-resolved `fileUri`) inside try/catch — `unsupported-format`/`no-changes` silently ignored, other failures `console.warn`ed with trackId/reason/message, never rethrown. TinyBase remains source of truth.
