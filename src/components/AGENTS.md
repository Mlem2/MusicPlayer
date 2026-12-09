# `src/components/` — Feature Components

Composite UI components that connect design-system primitives in [ui/AGENTS.md](ui/AGENTS.md) to TinyBase (`musicStore`) and Zustand (`usePlayerStore`, `useQueueStore`).

## Files

### `ListDisplay.tsx` (`ListDisplay`)
Renders the track list for the library screen.
- Reads `queue` (array of track IDs) from `useQueueStore`.
- Renders a `FlatList` with `RowDisplay` per `rowId` and `Divider` as `ItemSeparatorComponent`.

### `RowDisplay.tsx` (`RowDisplay`)
Renders a single track row (`{ rowId: string }`).
- Subscribes to the track row via `useRow(SONGS_TABLE_ID, rowId, STORE_ID)` (typed as `SongMetadata | undefined`).
- Reads `isCurrent` (`currentTrack?.id === rowId`) and `isPlaying` from `usePlayerStore`.
- On press (`handleSelectPress`):
  - Returns early if `!row?.File`.
  - Navigates to `/MainPlayer` via `useRouter()`.
  - Calls `usePlayerStore.getState().playTrack({ id: rowId, ...row })` only when `!isCurrent` (tapping the already-loaded track opens `MainPlayer` without restarting playback).
- Highlights the active track with `bg-overcastSteel/60`, `smudgedAmber` title/icon, and `pause` vs `caret-right` indicator.

### `MiniPlayer.tsx` (`MiniPlayer`)
Persistent bottom bar shown on the library screen.
- Reads `currentTrack` from `usePlayerStore`.
- Subscribes via `usePlayerStore.subscribe(...)` to mirror `progress` and `duration` into Reanimated shared values for `<ProgressSlider />`.
- Displays `<Artwork size={56} />`, fallback strings (`"Nothing playing"` / `"Select a track"`), and `<PreviousButton />`, `<PauseButton />`, `<NextButton />` inside `<Surface>`.

## Subdirectories

- [ui/AGENTS.md](ui/AGENTS.md) — Reusable design system primitives, sliders, and transport buttons.
