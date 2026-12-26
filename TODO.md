# TODO

## In Progress

- [ ] Implement track fingerprinting.
  - [x] Implement chromaprint bridge.
    - [x] iOS.
    - [x] Android.
  - [x] Set up proxy backend server.
  - [x] Set up API calls to AcoustID.
  - [x] Set up API calls to MusicBrainz.
  - [x] Live-verify proxy backend with real API keys.
  - [x] Implement fingerprint fetching.
  - [x] Implement TagLib.
  - [ ] Implement artwork fetching (see `PLAN.md`)
    - [ ] Add Cover Art Archive proxy endpoints (`server/`).
    - [ ] Fix empty embedded artwork writing 0-byte files on import.
    - [ ] Add binary artwork storage helper (`src/lib/artwork.ts`).
    - [ ] Wire artwork fetching into background queue (new imports only, `500` px).
    - [ ] Smoke test artwork fetching (iOS and/or Android).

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
- [x] Album row writes `AlbumName` instead of `Title` on import.

## Tech Debt & Ideas

- [ ] Replace current RN entry point.
- [ ] Track search.
- [ ] File import over the network.
- [ ] Files can be re-fingerprinted.

## Completed
