# `src/app/` — Expo Router Screens & Navigation

Routes only. Every file in this directory maps to an Expo Router screen or navigator layout. Keep reusable components, hooks, stores, and utilities outside `src/app/` (see [../components/AGENTS.md](../components/AGENTS.md), [../lib/AGENTS.md](../lib/AGENTS.md), [../stateStore/AGENTS.md](../stateStore/AGENTS.md)).

## Files

### `_layout.tsx` (`RootLayout`)
Root stack navigator and global provider shell:
- Calls `useAudioPlayerEvents()` at the top level so native `AudioModule` events stay wired across all screens.
- Wraps the tree in `GestureHandlerRootView` (required by `react-native-awesome-slider` and gesture handling), TinyBase `<Provider>`, `<Store />` (mounts and initializes `musicStore`), and `SafeAreaView` (`fadedCharcoal` background, light `StatusBar`).
- Defines a `<Stack>` with three routes:
  - `index` (`headerShown: false`)
  - `MainPlayer` (`headerBackButtonDisplayMode: "minimal"`, styled header with `washedBone` tint)
  - `Import` (title `"Import"`, minimal back button, `washedBone` tint)

### `index.tsx` (`Music` — Library Screen)
Primary route (`/`). Also imports `../../global.css` for NativeWind.
- Subscribes to track IDs via `useRowIds(SONGS_TABLE_ID, STORE_ID)`.
- Runs `initMusicStore()` on mount/update and syncs `rowIds` into `useQueueStore.getState().setQueue(rowIds)`.
- Renders:
  - Header row with `"Library"` (`STitle`) and a `"plus"` `IconButton` that calls `router.navigate("/Import")`.
  - `<ListDisplay />` inside a `flex-1` container.
  - `<MiniPlayer />` docked at the bottom.

### `MainPlayer.tsx` (`MainPlayer` — Full-Screen Player)
Opened by tapping a track row in `RowDisplay`.
- Reads `currentTrack` from `usePlayerStore`.
- Bridges `usePlayerStore` updates (`progress`, `duration`) into Reanimated shared values via `usePlayerStore.subscribe(...)`, skipping updates while `isScrubbing.value` is `true`.
- Renders `<Artwork size={300} />`, track `Title` / `Artist`, `<MainPlayerSlider />` (calls `usePlayerStore.getState().seek(value)` on `onSlidingComplete`), and transport controls (`PreviousButton`, `PauseButton`, `NextButton`).

### `Import.tsx` (`Import` — Audio Import Screen)
Allows importing local audio files into the library.
- Manages local `importing` boolean state to prevent duplicate concurrent imports and disable the CTA button.
- Calls `pickAudioFiles()` from `src/lib/importAudio.ts` and shows a summary `Alert` (`imported`, `skipped`, `failed` counts) or error alert.

## Conventions

- Import `useRouter`, `Link`, `router`, and `useLocalSearchParams` from `expo-router` (docs: https://docs.expo.dev/router/introduction.md).
- Style navigation headers and screen backgrounds using tokens from `src/theme/colors.js`.
