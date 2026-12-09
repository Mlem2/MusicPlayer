# `modules/metadata-module/` — Native Audio Metadata Extractor

Extracts ID3/MP4/container metadata and embedded cover art from local audio files.

## Files

- `expo-module.config.json` — Registers `MetadataModule` for `apple` and `expo.modules.metadatamodule.MetadataModule` for `android`.
- `src/MetadataModule.types.ts` — `TrackMetadata`: `{ Title?: string; Artist?: string; AlbumName?: string; Artwork?: string; File?: string }` and `MetadataModuleEvents = {}`.
- `src/MetadataModule.ts` — Exposes `getMetadata: (source: string) => Promise<TrackMetadata>` via `requireNativeModule("MetadataModule")`.
- `src/MetadataModule.web.ts` — Empty `registerWebModule` stub (unsupported on web).
- `ios/MetadataModule.swift` — Uses `AVURLAsset(url:)` and `asset.load(.commonMetadata)` (async/await), reading `.commonKeyTitle`, `.commonKeyArtist`, `.commonKeyAlbumName`, and `.commonKeyArtwork` (`dataValue` base64-encoded).
- `ios/MetadataModule.podspec` — CocoaPods spec (`ExpoModulesCore`).
- `android/src/main/java/expo/modules/metadatamodule/MetadataModule.kt` — Uses `MediaMetadataRetriever` (`METADATA_KEY_TITLE`, `METADATA_KEY_ARTIST`, `METADATA_KEY_ALBUM`, and `embeddedPicture` encoded with `Base64.NO_WRAP`), always calling `retriever.release()` in `finally`.
- `android/build.gradle` — Android library Gradle config (`expo-module-gradle-plugin`, namespace `expo.modules.metadatamodule`).

## Behavior & Platform Notes

- **Returned fields**: Both platforms omit missing keys rather than returning empty strings; `Artwork` is returned as a raw base64 string (no `data:` URI prefix) and persisted to disk by `src/lib/artwork.ts`.
- **URI resolution difference**:
  - iOS (`MetadataModule.swift`) only accepts `file://` URLs or absolute `/` paths; anything else throws `ERR_AUDIO_METADATA` (`"Invalid URL"`).
  - Android (`MetadataModule.kt`) accepts `file://`, `/`, or paths relative to `appContext.persistentFilesDirectory`.
