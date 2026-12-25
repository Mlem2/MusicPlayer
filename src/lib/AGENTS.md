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

### `artwork.ts` (`storeArtwork`)
- Ensures `Documents/imports/artwork` exists via `expo-file-system` (`Directory`, `Paths.document`).
- Sniffs PNG (`base64.startsWith("iVBOR")`) vs JPEG fallback and writes `<albumId>.png` / `<albumId>.jpeg` with `encoding: "base64"`.
- Returns `file.uri`. (Note: if `artworkBase64` is empty, it still writes an empty file—check callers before invoking when artwork is absent.)

### `importAudio.ts` (`pickAudioFiles`, `ImportResult`)
Multi-file import pipeline:
1. Calls `initMusicStore()`.
2. Opens `DocumentPicker.getDocumentAsync` for `audio/mpeg`, `audio/mp4`, `audio/x-m4a`, `audio/aac`, `audio/wav`, `audio/x-wav` (`multiple: true`, `copyToCacheDirectory: true`).
3. Filters by `ALLOWED_EXTENSIONS` (`.mp3`, `.m4a`, `.aac`, `.wav`); unsupported extensions increment `skipped`.
4. Copies each file into `Documents/imports/<timestamp>-<index>-<sanitizedName><ext>`.
5. Calls `MetadataModule.getMetadata(destination.uri)`.
6. Computes `albumId` via `buildAlbumId({ Artist, Album })` from `buildAlbumId.ts`: requires both `Artist` and `Album` non-empty, normalizes (`NFC`, trim, lowercase, collapse whitespace), and hashes `Artist + Album` with SHA-256 (`expo-crypto`).
7. Upserts the album row in `ALBUMS_TABLE_ID` writing `Title` (not `AlbumName`) and persisting artwork via `storeArtwork` if missing, then inserts a UUID track row (`Crypto.randomUUID()`) into `SONGS_TABLE_ID` with `File: "imports/<fileName>"` and empty `RecordingId`/`ReleaseId`/`FingerprintHash`. `Title` falls back to the filename-derived `baseName` when no embedded title exists.
8. After inserting the row, enqueues background identification via `enqueueTrackIdentification` (not awaited) with `hasEmbeddedTitle`/`fallbackTitle` so filename-fallback titles remain fillable; import itself never blocks on fingerprinting/network.
9. Returns `{ canceled, imported, skipped, failed }`.

### `buildAlbumId.ts` (`buildAlbumId`)
- SHA-256 album key over normalized `Artist + Album` (`NFC`/trim/lowercase/collapsed whitespace); returns `""` when either part is empty or whitespace-only (hash input unchanged otherwise).

### `fingerprintApi.ts` (`lookupAcoustId`, `getMusicBrainzRecording`, `isFingerprintApiConfigured`)
- Typed client for the `server/` proxy mirroring `server/app/schemas.py` (`AcoustIdLookupRequest`/`Response`, `MusicBrainzRecording`). Base URL from `EXPO_PUBLIC_API_BASE_URL` (see root `.env.example`); unset = `not-configured` without fetch.
- `fetch` with `AbortController` timeout (default 15s) and typed `ApiResult<T>` errors (`not-configured`/`timeout`/`aborted`/`network`/`http`, with `Retry-After` parsed on 429 as seconds or HTTP-date). No automatic retries.

### `identifyTrack.ts` (`identifyTrack`, `ACOUSTID_MATCH_THRESHOLD`)
- Pure-ish helper (fingerprint + HTTP only, never throws for expected failures — native result is null-guarded — and no store writes): returns early with `error.kind === "not-configured"` before any native fingerprinting when the API base URL is unset (so no `FingerprintHash` is persisted while unconfigured); otherwise `FingerprintModule.GetFingerprint(fileUri, 0)` → AcoustID lookup → highest-scoring recording with finite `score >= 0.85` → MusicBrainz recording when the AcoustID id is a UUID (AcoustID-only fallback otherwise).
- Builds a fill-missing-only patch (`Artist`/`AlbumName` only when currently empty; `Title` only when `!hasEmbeddedTitle`) and returns `fingerprintHash`, `recordingId`, `releaseId`, `matched`, `score?`. Failures surface as `error` (`kind`: `fingerprint`/`invalid-fingerprint`/API kind, plus `status`/`message`) instead of silently returning a bare no-match; a failed MusicBrainz lookup with AcoustID fallback sets `warning`.

### `fingerprintQueue.ts` (`enqueueTrackIdentification`)
- Sequential (concurrency 1) in-memory background worker with queued/in-flight `trackId` dedup; synchronous enqueue, never throws to caller.
- Per job: reads the TinyBase row, resolves the file URI, runs `identifyTrack`, then **re-reads the fresh row** (returns without writes if it vanished) and bases all patch checks on it. Persists `FingerprintHash` even without a match, applies fill-missing-only `Artist`/`AlbumName`/`Title` (title only when no embedded title and fresh title is empty or still the filename fallback), fills empty `RecordingId`/`ReleaseId`, and links/creates the album (`Title`/`Artist`/`Artwork`) when effective `Artist`+`AlbumName` become known — re-checking track existence before setting `AlbumId`, and filling missing album/track artwork from whichever side has it. `error` (except `not-configured`) and `warning` outcomes are `console.warn`ed with the trackId; unexpected failures likewise, and the queue continues.
- **TagLib write-back (FP-4)**: fields written to TinyBase in the fill-missing-only branches above are also accumulated into a `writePatch: MetadataWritePatch` (only fields newly filled — embedded tags are never overwritten). After all TinyBase updates, if non-empty: re-check the track still exists, apply the active-playback guard (`usePlayerStore.getState()` `currentTrack?.id`/`pendingTrackId` === trackId → `console.warn` skip), then `await MetadataModule.writeMetadata(fileUri, writePatch)` (using the already-resolved `fileUri`) inside try/catch — `unsupported-format`/`no-changes` silently ignored, other failures `console.warn`ed with trackId/reason/message, never rethrown. TinyBase remains source of truth.
