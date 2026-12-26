# TODO

## In Progress

- [x] Implement track fingerprinting.
  - [x] Implement chromaprint bridge.
    - [x] iOS.
    - [x] Android.
  - [x] Set up proxy backend server.
  - [x] Set up API calls to AcoustID.
  - [x] Set up API calls to MusicBrainz.
  - [x] Live-verify proxy backend with real API keys.
  - [x] Implement fingerprint fetching.
  - [x] Implement TagLib.
  - [x] Implement artwork fetching (see `PLAN.md`)
    - [x] Add Cover Art Archive proxy endpoints (`server/`).
    - [x] Fix empty embedded artwork writing 0-byte files on import.
    - [x] Add binary artwork storage helper (`src/lib/artwork.ts`).
    - [x] Wire artwork fetching into background queue (new imports only, `500` px).
    - [x] Fix cover art `size` query param 422 (Literal -> IntEnum) in `server/`.
    - [x] Embed artwork into MP3 files (TagLib ID3v2 APIC).
    - [x] Smoke test MP3 APIC embedding (iOS and/or Android).
    - [x] Smoke test artwork fetching (iOS and/or Android).

## Up Next

- [ ] Implement queue for instant track change
  - [ ] iOS.
  - [ ] Android.
- [ ] Implement background play
- [ ] Handle OS interruption
- [ ] Implement album list.
- [ ] Implement utility buttons.
  - [ ] Shuffle.
  - [ ] Loop.
- [ ] Implement account management
- [ ] Implement file syncing

## Bugs & Issues

- [ ] Duplicate files on import.
- [x] Android using wrong backend url.
- [x] Cover art is not fetched in batch importing (fixed: 503 passthrough + Retry-After, 25s/30s CAA timeouts, 1.0s CAA interval, client transient retries + group fallback, post-loop enqueue; pending batch device re-test)
- [x] Album row writes `AlbumName` instead of `Title` on import.

## Tech Debt & Ideas

- [ ] Replace current RN entry point.
- [ ] Track search.
- [ ] File import over the network.
- [ ] Files can be re-fingerprinted.

## Completed
