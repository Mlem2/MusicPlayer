# MyMusicPlayer

> **Work in Progress** — Local import, playback, audio fingerprinting, metadata/artwork tagging, and the backend proxy are working. Background playback, album views, and syncing are still planned.

A local-first music player for iOS and Android built with Expo, React Native, and TypeScript. It imports audio files from your device, identifies tracks and cover art using Chromaprint fingerprinting and a FastAPI proxy, writes missing tags/artwork back to MP3 files, and stores your library on-device.

## Features

- Import local MP3, M4A, AAC, and WAV files
- Play, pause, seek, and skip tracks with a custom native audio module
- Generate **Chromaprint** audio fingerprints natively (iOS & Android)
- Identify tracks and fetch cover art via a rate-limited **FastAPI** proxy (AcoustID, MusicBrainz, Cover Art Archive)
- Write missing metadata and cover art back into MP3 files with **TagLib**
- Persist library data locally with **TinyBase + MMKV** (works offline without the backend)

## Tech Stack

- **App:** Expo, React Native, TypeScript, Expo Router, NativeWind, TinyBase + MMKV, Zustand
- **Native Modules:** Swift, Kotlin, Objective-C++, C++/JNI (Chromaprint, TagLib)
- **Backend:** Python, FastAPI, `httpx`, `pytest` (54 tests)

## Getting Started

This app uses custom native modules, so **Expo Go will not work** — you need a local dev build.

### 1. Mobile App

```bash
npm install
cp .env.example .env.local
```

Set `EXPO_PUBLIC_API_BASE_URL` in `.env.local` if you want automatic track identification (use `http://localhost:5000` for iOS Simulator, `http://10.0.2.2:5000` for Android Emulator, or leave blank for offline-only import).

```bash
npx expo run:ios
# or
npx expo run:android
```

### 2. Backend Proxy (Optional)

```bash
cd server
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

Add your `ACOUSTID_API_KEY` and a contact email in `MUSICBRAINZ_USER_AGENT`, then run:

```bash
uvicorn app.main:app --reload --port 5000
```

## Checks

```bash
npx tsc --noEmit
npx expo lint
cd server && .venv/bin/pytest -q
```

## Roadmap

- Instant track-change queue
- Background playback & OS interruption handling
- Album list view & track search
- Shuffle and loop controls
- Duplicate-file detection on import

## License

See [LICENSE](LICENSE).
