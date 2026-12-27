# `src/stateStore/` — Ephemeral Zustand Playback & Queue State

Holds runtime-only playback and queue state in Zustand. Persisted library records live in TinyBase (see [../lib/AGENTS.md](../lib/AGENTS.md)). Keep that boundary strict: never persist playback position/queue here unless explicitly designed, and do not duplicate TinyBase track tables into Zustand.

## Files

### `usePlayerStore.ts` (`usePlayerStore`)
Tracks the active audio session and dispatches commands to `AudioModule`:
- **State**:
  - `currentTrack: PlayerTrack | null` (`{ id, Title, Artist?, AlbumName?, Artwork?, File? }`)
  - `pendingTrackId: string | null` — Bridges `playTrack(track)` to the asynchronous native `onTrackChange` event, because `AudioModule` does not take/echo a track ID.
  - `isPlaying: boolean`
  - `progress: number` (seconds)
  - `duration: number` (seconds)
- **Actions**:
  - `playTrack(track)` — Sets `pendingTrackId`, resolves URI with `resolveTrackUri(track.File ?? "")`, resolves artwork with `resolveArtworkUri(track.Artwork ?? "")` (relative persisted artwork → absolute URI for the native player; legacy absolute/remote values pass through unchanged), and calls `AudioModule.setupAudio(uri, metadata)`.
  - `play()`, `pause()`, `togglePlayPause()` — Delegates to `AudioModule.playAudio()` / `AudioModule.pauseAudio()`. Actual `isPlaying` updates arrive via `onPlaybackStateChange`.
  - `seek(seconds)` — Optimistically sets `progress` and calls `AudioModule.seekAudio(seconds)`.
  - `setTrackFromEvent(name, artist, duration, albumName, artwork)` — Called from `useAudioPlayerEvents`. Resolves `trackId` from `pendingTrackId ?? useQueueStore.getState().getCurrentTrack() ?? ""`, syncs `useQueueStore.setCurrentTrackById(trackId)`, sets `currentTrack`, clears `pendingTrackId`, resets `progress` to `0`, and stores `duration`.
  - `setPlaybackState(isPlaying)` / `setProgress(progress, duration)` — Updated by native event listeners (`setProgress` preserves prior `duration` if incoming `duration <= 0`).
  - `updateCurrentTrackArtwork(trackId, artworkPath)` — Ephemeral live sync for fetched artwork: no-op unless both args are non-empty and `currentTrack?.id === trackId`; otherwise sets `currentTrack` to `{ ...currentTrack, Artwork: resolveArtworkUri(artworkPath) }` (resolved URI stored ephemerally; TinyBase keeps the relative path). Persisted artwork remains TinyBase-only (see `fingerprintQueue.ts`).

### `useQueueStore.ts` (`useQueueStore`)
Manages the ordered list of track IDs and cursor position:
- **State**: `queue: string[]`, `currentIndex: number | null`.
- **Actions**: `setQueue`, `getQueue`, `clearQueue`, `setCurrentIndex`, `setCurrentTrackById(trackId)` (sets `currentIndex` to `indexOf(trackId)` or `null` if not found), `getCurrentTrack()`, `getNextTrack()`, `getPrevTrack()`.
- Note: `src/app/index.tsx` currently overwrites `queue` with `rowIds` from TinyBase whenever library row IDs load/change.
