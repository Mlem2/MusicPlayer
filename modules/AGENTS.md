# `modules/` — Local Native Expo Modules

Hand-written, version-controlled Expo Modules (`apple` and `android` platforms; web stubs are unimplemented placeholders).

> **Important:** Unlike the git-ignored root `ios/` and `android/` directories (which are generated via Expo Continuous Native Generation), code in `modules/` is authored directly here. Because these modules contain native Swift, Objective-C++, Kotlin, and C++ code, **Expo Go will not work** — rebuild a development client with `npx expo run:ios`, `npx expo run:android`, or `npx eas-cli@latest build --profile development` after native changes.

## Modules

- [audio-module/AGENTS.md](audio-module/AGENTS.md) — Native audio playback (`AVAudioPlayer` on iOS, `MediaPlayer` on Android) and playback/progress events.
- [metadata-module/AGENTS.md](metadata-module/AGENTS.md) — Audio tag & artwork extraction (`AVURLAsset` on iOS, `MediaMetadataRetriever` on Android).
- [fingerprint-module/AGENTS.md](fingerprint-module/AGENTS.md) — Chromaprint acoustic fingerprinting with vendored C++ (`vendor/chromaprint/`), iOS Obj-C++ (`AVAssetReader` + Accelerate `vDSP`), and Android `MediaCodec`/JNI/CMake (`kissfft`).

## Shared Conventions

- Each module exposes its JS bridge via `requireNativeModule("<ModuleName>")` in `src/<ModuleName>.ts` and registers a `registerWebModule` stub in `src/<ModuleName>.web.ts`.
- Platform entry points are declared in each module's `expo-module.config.json`.
- Source TypeScript files in `src/` import these modules directly (e.g. `../../modules/audio-module/src/AudioModule`).
