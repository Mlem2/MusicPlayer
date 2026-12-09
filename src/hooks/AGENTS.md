# `src/hooks/` — Custom React Hooks

## Files

### `useAudioPlayerEvents.ts` (`useAudioPlayerEvents`)
Mounted once in `src/app/_layout.tsx` (`RootLayout`) using Expo's `useEventListener` to bridge native `AudioModule` events to Zustand and TinyBase:

- **`onTrackChange`** — Receives `{ name, artist, duration, albumName, artwork }` and calls `usePlayerStore.getState().setTrackFromEvent(...)`, which promotes `pendingTrackId` to `currentTrack.id`, updates `useQueueStore`, resets `progress` to `0`, and stores `duration`.
- **`onProgressUpdate`** — Receives `{ currentTime, duration }` (~100ms intervals while playing) and calls `usePlayerStore.getState().setProgress(currentTime, duration)`.
- **`onPlaybackStateChange`** — Receives `{ playbackState }` and calls `usePlayerStore.getState().setPlaybackState(playbackState)`.
- **`onTrackFinish`** — Queries `useQueueStore.getState().getNextTrack()`, fetches that track row from `musicStore.getRow(SONGS_TABLE_ID, nextTrackId)`, and if `row?.File` exists, calls `usePlayerStore.getState().playTrack({ id: nextTrackId, ...row })` to auto-advance playback.

## Rules

- Keep this hook mounted at the root layout level only so event listeners are not duplicated per screen.
- Access Zustand via `.getState()` inside event callbacks rather than subscribing React state, avoiding unnecessary re-renders in `RootLayout`.
