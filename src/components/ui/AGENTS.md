# `src/components/ui/` — Design System & Playback Controls

Low-level themed primitives and playback controls styled with NativeWind v4 and colors from `src/theme/colors.js`.

## Layout & Display Primitives

- **`Screen.tsx` (`Screen`)** — Full-screen container (`flex-1 bg-fadedCharcoal`) accepting `ViewProps` + `children`.
- **`Surface.tsx` (`Surface`)** — Elevated container (`bg-overcastSteel`) used for bars/cards such as `MiniPlayer`.
- **`Divider.tsx` (`Divider`)** — `1px` horizontal rule (`h-px bg-washedBone/10`).
- **`Artwork.tsx` (`Artwork`)** — Square rounded album art container (`size = 56`, `className`, `artworkPath`). Resolves `artworkPath` via `resolveArtworkUri` before rendering (relative persisted `imports/artwork/<file>` → absolute URI; legacy absolute `file://`/`/` and `http(s)://` values pass through), renders `<Image source={{ uri: resolved }} />` when the resolved value is truthy, or a centered `customer-service` AntDesign icon in `smudgedAmber` as placeholder. This centrally covers `RowDisplay`, `MiniPlayer`, and `MainPlayer` (all render through `Artwork`).
- **`Text.tsx`** — Base `Text` (`variant`: `"title" | "subtitle" | "sTitle" | "sSubtitle" | "xsTitle" | "xsSubtitle" | "body" | "caption" | "accent"`) and convenience wrappers: `Title`, `Subtitle`, `STitle`, `SSubtitle`, `XSTitle`, `XSSubtitle`, `Body`, `Caption`, `AccentText`. Default color is `washedBone` (muted variants use `washedBone/60`; `accent` uses `smudgedAmber`).

## Buttons & Transport Controls

- **`IconButton.tsx` (`IconButton`)** — `Pressable` wrapper around `@react-native-vector-icons/ant-design` (`hitSlop={8}`, `accessibilityRole="button"`). Supports `variant`: `"ghost"` (default, `washedBone` icon) and `"filled"` (`bg-smudgedAmber` circle, `fadedCharcoal` icon). Dims to `opacity-40` when `disabled`.
- **`PauseButton.tsx` (`PauseButton`)** — Filled `IconButton` toggling between `"pause"` and `"caret-right"` based on `usePlayerStore.isPlaying`. Disabled when `currentTrack === null`. Calls `usePlayerStore.getState().togglePlayPause()`.
- **`NextButton.tsx` (`NextButton`)** — `"step-forward"` `IconButton`. Derives `nextTrackId` from `useQueueStore` (`queue[currentIndex + 1]`) and loads metadata via `useRow(SONGS_TABLE_ID, nextTrackId ?? "", STORE_ID)`. Disabled if `!nextTrackId || !row?.File`. Calls `playTrack(...)` on press.
- **`PreviousButton.tsx` (`PreviousButton`)** — `"step-backward"` `IconButton`. If `progress > 3` seconds (`RESTART_THRESHOLD_SECONDS`), seeks back to `0` (`seek(0)`); otherwise plays `queue[currentIndex - 1]` from TinyBase `useRow`. Disabled only when neither a previous track exists nor `canRestart` is true.

## Sliders

- **`Slider.tsx` (`Slider`)** — Wraps `react-native-awesome-slider`'s `Slider` with NativeWind `cssInterop` mapping `className` → `style` and `containerClassName` → `containerStyle`.
- **`ProgressSlider.tsx` (`ProgressSlider`)** — Read-only `2px` progress bar (`renderThumb={() => null}`, `disableTapEvent`, `disableTrackPress`) styled with `smudgedAmber` active / `overcastSteel` inactive track colors. Used in `MiniPlayer`.
- **`MainPlayerSlider.tsx` (`MainPlayerSlider`)** — Interactive scrubbable slider (`containerClassName = "h-4"` default) using `smudgedAmber` / `overcastSteel` track tints. Used in `MainPlayer`.
