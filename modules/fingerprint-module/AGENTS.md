# `modules/fingerprint-module/` — Native Chromaprint Audio Fingerprinting

Generates AcoustID-compatible Chromaprint fingerprints from local audio files using vendored C++ Chromaprint, `AVAssetReader` + `vDSP` on iOS, and `MediaExtractor`/`MediaCodec` + JNI + `kissfft` on Android.

## Files

- `expo-module.config.json` — Registers `FingerprintModule` (with `podspecPath: "FingerprintModule.podspec"`) for `apple` and `expo.modules.fingerprintmodule.FingerprintModule` for `android`.
- `src/FingerprintModule.ts` — Exposes `GetFingerprint(source: string, maxDuration?: number): Promise<{ fingerprint: string; hash: string; duration: number }>`.
- `src/FingerprintModule.types.ts` — Placeholder types file.
- `src/FingerprintModule.web.ts` — Empty `registerWebModule` stub (unsupported on web).

### iOS Implementation (`ios/` + `FingerprintModule.podspec`)
- `ios/FingerprintModule.swift` — Expo module entry point. Validates `file://` or `/` URLs (throws `ERR_FINGERPRINT_MODULE` otherwise), defaults `maxDuration <= 0` or `nil` to `120.0` seconds, and calls `ChromaprintBridge.generateFingerprint(for:maxDuration:)`.
- `ios/ChromaprintBridge.h` / `ios/ChromaprintBridge.mm` — Objective-C++ bridge that decodes the first audio track via `AVAssetReader` + `AVAssetReaderTrackOutput` directly into 44.1 kHz mono 16-bit signed little-endian PCM, feeds samples to `chromaprint_feed`, and returns `{ fingerprint, hash, duration }` (`hash` formatted as 8-char lowercase hex `%08x`; `duration` prefers `asset.duration` if finite/positive, falling back to processed sample duration).
- `FingerprintModule.podspec` — Compiles `vendor/chromaprint` directly with `USE_VDSP=1` (`Accelerate` framework), `USE_INTERNAL_AVRESAMPLE=1`, `CHROMAPRINT_NODLL=1`, excluding upstream `fft_lib_{avfft,avtx,fftw3,kissfft}` and `*_test.cpp`.

### Android Implementation (`android/`)
- `android/src/main/java/expo/modules/fingerprintmodule/FingerprintModule.kt` — Expo module entry point. Resolves `file://` or `/` paths (throws `ERR_FINGERPRINT_MODULE` otherwise), defaults `maxDuration <= 0` to `120.0` seconds, and delegates to `FingerprintGenerator.generate`.
- `android/src/main/java/expo/modules/fingerprintmodule/FingerprintGenerator.kt` — Extracts the first `audio/*` track with `MediaExtractor`, decodes via `MediaCodec` (with a 10s stall timeout), converts 16-bit or float PCM (`ENCODING_PCM_16BIT` / `ENCODING_PCM_FLOAT`) to mono and linearly resamples to 44.1 kHz via `MonoPcmResampler`, feeds `ChromaprintNative`, and returns `{ fingerprint, hash, duration }`.
- `android/src/main/java/expo/modules/fingerprintmodule/ChromaprintNative.kt` — `System.loadLibrary("chromaprint_jni")` and `external` JNI bindings (`nativeNew`, `nativeStart`, `nativeFeed`, `nativeFinish`, `nativeGetFingerprint`, `nativeGetHash`, `nativeFree`).
- `android/src/main/cpp/chromaprint_jni.cpp` — C++ JNI bridge wrapping `chromaprint.h` (`CHROMAPRINT_ALGORITHM_DEFAULT`) with opaque `jlong` context pointers.
- `android/src/main/cpp/CMakeLists.txt` — Builds `chromaprint_jni` shared library against vendored `chromaprint` configured with `FFT_LIB="kissfft"`, `AUDIO_PROCESSOR_LIB="none"`, `USE_INTERNAL_AVRESAMPLE=ON`, `BUILD_TESTS=OFF`, `BUILD_TOOLS=OFF`, `BUILD_SHARED_LIBS=OFF`.
- `android/build.gradle` — Wires CMake `3.22.1` (`-std=c++14`) and `consumer-rules.pro`.

### Vendored Source (`vendor/chromaprint/`)
- Upstream Chromaprint C/C++ library + `kissfft` + internal `avresample`. **Do not modify files under `vendor/`** unless intentionally updating the vendored dependency; adjust platform integration in `ios/`, `android/`, `FingerprintModule.podspec`, or `CMakeLists.txt` instead.
