# AGENTS.md

MyMusicPlayer is a local-first music player for iOS and Android built with Expo, React Native, and TypeScript. It imports local audio files, extracts metadata/artwork and Chromaprint fingerprints natively, persists the library locally, and plays audio through custom Expo native modules.

## Commands

This project uses **npm** (`package-lock.json`), not Bun.

```bash
npx expo start                 # start the dev server
npx expo run:ios               # local dev build (required — native modules)
npx expo run:android           # local dev build (required — native modules)
npx expo install <package>     # ALWAYS use instead of npm install — resolves SDK-compatible versions
npx expo lint                  # lint
npx tsc --noEmit               # typecheck
npx expo-doctor                # diagnose dependency and config issues
npx expo install --fix         # fix incompatible package versions
```

Run `npx expo lint` and `npx tsc --noEmit` before declaring any task done.

## Tech stack

- Expo SDK 57, React 19, React Native 0.86, TypeScript (`strict`)
- Expo Router (file-based routing)
- NativeWind v4 + Tailwind CSS (colors from `src/theme/colors.js`)
- TinyBase + MMKV (persisted library) & Zustand (ephemeral playback/queue)
- `react-native-reanimated` + `react-native-awesome-slider`, `@react-native-vector-icons/ant-design`

## Directory Guide

Read the `AGENTS.md` in any directory before modifying files inside it:

- [`src/app/AGENTS.md`](src/app/AGENTS.md) — Expo Router screens and root layout (`_layout.tsx`, `index.tsx`, `MainPlayer.tsx`, `Import.tsx`).
- [`src/components/AGENTS.md`](src/components/AGENTS.md) — Feature components (`ListDisplay`, `RowDisplay`, `MiniPlayer`).
- [`src/components/ui/AGENTS.md`](src/components/ui/AGENTS.md) — Design system primitives, sliders, and transport buttons.
- [`src/hooks/AGENTS.md`](src/hooks/AGENTS.md) — `useAudioPlayerEvents` native-to-Zustand bridge.
- [`src/lib/AGENTS.md`](src/lib/AGENTS.md) — TinyBase schema/store/persister (`musicStore`), `StoreProvider`, `importAudio`, `artwork`.
- [`src/stateStore/AGENTS.md`](src/stateStore/AGENTS.md) — Ephemeral Zustand stores (`usePlayerStore`, `useQueueStore`).
- [`src/theme/AGENTS.md`](src/theme/AGENTS.md) — `colors.js` palette and Tailwind integration.
- [`modules/AGENTS.md`](modules/AGENTS.md) — Local native Expo modules overview:
  - [`modules/audio-module/AGENTS.md`](modules/audio-module/AGENTS.md) — Native playback (`AVAudioPlayer` / `MediaPlayer`).
  - [`modules/metadata-module/AGENTS.md`](modules/metadata-module/AGENTS.md) — Native tag/artwork extraction (`AVURLAsset` / `MediaMetadataRetriever`).
  - [`modules/fingerprint-module/AGENTS.md`](modules/fingerprint-module/AGENTS.md) — Chromaprint fingerprinting (iOS Obj-C++ / Android JNI + CMake).
- [`server/AGENTS.md`](server/AGENTS.md) — FastAPI proxy backend for AcoustID/MusicBrainz/Cover Art Archive (`heroku local`).

## Global Rules

- **Progress must be tracked both in TODO.md and PROGRESS.md**: TODO.md will contain only simple todos that is human readable, PROGRESS.md will contain more detailed progress tracking, with fine grained tasks, evidence of completion, and status (not started, in progress, done).
- **IOS and ANDROID emulators**: Once ran they must be manually turned off, do not let them run indefinitely.
- **Continuous Native Generation (CNG)**: Root `ios/` and `android/` are git-ignored and generated. Never create or edit them by hand — configure native behavior in `app.json`, config plugins, or `modules/`.
- **Development builds required**: Because `modules/` contains custom native code, **Expo Go will not work**; use `npx expo run:ios`, `npx expo run:android`, or `npx eas-cli@latest build --profile development`.
- **State boundary**: Keep persisted library data in TinyBase (`src/lib/`) and ephemeral playback/queue state in Zustand (`src/stateStore/`).
- **Routing**: Keep only Expo Router route files and `_layout.tsx` inside `src/app/`.
- **Dependencies & Docs**: Prefer recommended Expo modules (`https://docs.expo.dev/versions/latest/index.md`) and EAS CLI (`npx eas-cli@latest`).
- **Styling**: Add new colors to `src/theme/colors.js` rather than hardcoding hex values.
- **Verification**: Run `npx expo lint` and `npx tsc --noEmit` before finishing.
