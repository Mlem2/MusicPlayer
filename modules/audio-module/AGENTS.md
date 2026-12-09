# `modules/audio-module/` — Native Audio Playback Module

Provides local audio file playback and emits real-time playback/progress events to JS.

## Files

- `expo-module.config.json` — Registers `AudioModule` for `apple` and `expo.modules.audiomodule.AudioModule` for `android`.
- `src/AudioModule.types.ts` — Exported types:
  - `TrackMetadata`: `{ name: string; artist: string; albumName: string; artwork: string }`
  - `ProgressUpdateEvent`: `{ currentTime: number; duration: number }` (seconds)
  - `PlaybackStateChangeEvent`: `{ playbackState: boolean }`
  - `TrackChangeEvent`: `{ name: string; artist: string; duration: number; albumName: string; artwork: string }`
  - `ExpoAudioModuleEvents`: `"onProgressUpdate" | "onPlaybackStateChange" | "onTrackChange" | "onTrackFinish"`
- `src/AudioModule.ts` — Declares `AudioModule` (`setupAudio`, `playAudio`, `pauseAudio`, `seekAudio`, `getAudioProgress`, `getAudioDuration`) via `requireNativeModule("AudioModule")`.
- `src/AudioModule.web.ts` — Empty `registerWebModule` stub (unsupported on web).
- `ios/AudioModule.swift` — iOS implementation using `AVAudioPlayer`, `AVAudioSession` (`.playback` category), and `AudioPlayerDelegate` (`AVAudioPlayerDelegate`).
- `ios/AudioModule.podspec` — CocoaPods spec (`ExpoModulesCore`).
- `android/src/main/java/expo/modules/audiomodule/AudioModule.kt` — Android implementation using `android.media.MediaPlayer` and `Handler(Looper.getMainLooper())`.
- `android/build.gradle` — Android library Gradle config (`expo-module-gradle-plugin`, namespace `expo.modules.audiomodule`).

## Behavior & Platform Notes

- **URI resolution**: Both platforms accept `file://` URIs, absolute `/` paths, or paths relative to the Documents / persistent files directory (`FileManager` `.documentDirectory` on iOS; `appContext.persistentFilesDirectory` on Android).
- **Progress timer**: Polls every `0.1s` (`100ms`) while playing and emits `onProgressUpdate`; stopped on pause, completion, or teardown (`OnDestroy` on Android).
- **Events on `setupAudio`**: Stops existing playback/timer, prepares and immediately starts playing the new track, then emits `onTrackChange`, `onPlaybackStateChange`, and starts the progress timer.
- **Sync vs Async**:
  - On iOS, all exposed functions (including `setupAudio`) are `AsyncFunction`s.
  - On Android, `setupAudio` is a synchronous `Function` (and throws on invalid/missing files), whereas `playAudio`, `pauseAudio`, `seekAudio`, `getAudioProgress`, and `getAudioDuration` are `AsyncFunction`s.
  - Note: `src/AudioModule.ts` types `getAudioProgress` and `getAudioDuration` as returning `number` synchronously even though both native implementations register them as `AsyncFunction`s (which return `Promise<number>` at runtime).
