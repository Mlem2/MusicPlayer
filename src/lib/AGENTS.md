# `src/lib/` — Persisted Store, Schema & Import Pipeline

Manages the TinyBase + MMKV persisted library, local file/artwork storage, and the audio import pipeline. Keep ephemeral playback/queue state out of this directory (see [../stateStore/AGENTS.md](../stateStore/AGENTS.md)).

## Files

### `schema.ts` (`schema`)
TinyBase `TablesSchema` defining two tables:
- `tracks`: `Title` (string), `Artist` (string, default `""`), `AlbumName` (string, default `""`), `AlbumId` (string, default `""`), `Artwork` (string, default `""`), `File` (string).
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
5. Calls `MetadataModule.getMetadata(destination.uri)` and (currently for testing) `FingerprintModule.GetFingerprint(destination.uri, 0)`.
6. Computes `albumId` via `BuildAlbumId({ Artist, Album })`: requires both `Artist` and `Album` non-empty, normalizes (`NFC`, trim, lowercase, collapse whitespace), and hashes `Artist + Album` with SHA-256 (`expo-crypto`).
7. Upserts the album row in `ALBUMS_TABLE_ID` (persisting artwork via `storeArtwork` if missing) and inserts a UUID track row (`Crypto.randomUUID()`) into `SONGS_TABLE_ID` with `File: "imports/<fileName>"`.
   - Note: `importAudio.ts` currently writes `AlbumName` when creating a new `albums` row, while `schema.ts` defines `Title` on `albums`. Keep this in mind when reading or migrating album rows.
8. Returns `{ canceled, imported, skipped, failed }`.
