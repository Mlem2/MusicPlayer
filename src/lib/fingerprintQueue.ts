import { File } from "expo-file-system";
import {
  AlbumMetadata,
  ALBUMS_TABLE_ID,
  musicStore,
  resolveArtworkUri,
  resolveTrackUri,
  SONGS_TABLE_ID,
  SongMetadata,
} from "./musicStore";
import { buildAlbumId } from "./buildAlbumId";
import { identifyTrack } from "./identifyTrack";
import MetadataModule from "../../modules/metadata-module/src/MetadataModule";
import type { MetadataWritePatch } from "../../modules/metadata-module/src/MetadataModule.types";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import { fetchCoverArt, withTransientRetry } from "./fingerprintApi";
import { storeArtworkBytes } from "./artwork";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MISSING_COVER_ART_TTL_MS = 60 * 60 * 1000;
const MISSING_COVER_ART_MAX_ENTRIES = 512;

// Known-missing cover-art caches: Map<id, expiry timestamp (Date.now()-based)>.
// Only definitive 404s populate them; entries expire after the TTL so a
// transient CDN 404 or newly uploaded cover is retried in a later session/job.
const missingCoverArtReleaseIds = new Map<string, number>();
const missingCoverArtReleaseGroupIds = new Map<string, number>();

const pruneExpiredMissing = (
  map: Map<string, number>,
  now: number = Date.now(),
): void => {
  for (const [id, expiry] of map) {
    if (expiry <= now) {
      map.delete(id);
    }
  }
};

const isKnownMissing = (map: Map<string, number>, id: string): boolean => {
  pruneExpiredMissing(map);
  return map.has(id);
};

const markMissing = (map: Map<string, number>, id: string): void => {
  const now = Date.now();
  pruneExpiredMissing(map, now);
  // Refresh insertion order so eviction (oldest-first) treats it as newest.
  map.delete(id);
  map.set(id, now + MISSING_COVER_ART_TTL_MS);
  while (map.size > MISSING_COVER_ART_MAX_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
};

export type TrackIdentificationJob = {
  trackId: string;
  fileUri: string;
  hasEmbeddedTitle: boolean;
  hasEmbeddedArtwork: boolean;
  fallbackTitle: string;
};

const queue: TrackIdentificationJob[] = [];
const activeTrackIds = new Set<string>();
let draining = false;

const isEmpty = (value: string | undefined | null): boolean =>
  !(value ?? "").trim();

const processJob = async (job: TrackIdentificationJob): Promise<void> => {
  const initialRow = musicStore.getRow(SONGS_TABLE_ID, job.trackId) as
    SongMetadata | undefined;
  if (!initialRow) return;

  let fileUri = job.fileUri;
  try {
    const resolved = resolveTrackUri(initialRow.File);
    if (resolved) fileUri = resolved;
  } catch {
    // Fall back to the URI captured at import time.
  }

  const outcome = await identifyTrack({
    fileUri,
    current: {
      Title: initialRow.Title ?? "",
      Artist: initialRow.Artist ?? "",
      AlbumName: initialRow.AlbumName ?? "",
    },
    hasEmbeddedTitle: job.hasEmbeddedTitle,
  });

  if (outcome.error && outcome.error.kind !== "not-configured") {
    console.warn(
      `Track identification failed for track ${job.trackId}: ${outcome.error.kind}` +
        `${outcome.error.status !== undefined ? ` ${outcome.error.status}` : ""} ${outcome.error.message}`,
    );
  }
  if (outcome.warning) {
    console.warn(
      `Track identification warning for track ${job.trackId}: ${outcome.warning}`,
    );
  }
  if (outcome.skipReason && !outcome.error && !outcome.warning) {
    console.warn(
      `Track identification skipped for track ${job.trackId}: ${outcome.skipReason}`,
    );
  }

  // Re-read after the await: all patch checks below use the fresh row.
  const row = musicStore.getRow(SONGS_TABLE_ID, job.trackId) as
    SongMetadata | undefined;
  if (!row) return;

  if (outcome.fingerprintHash) {
    musicStore.setCell(
      SONGS_TABLE_ID,
      job.trackId,
      "FingerprintHash",
      outcome.fingerprintHash,
    );
  }

  let effectiveArtist = row.Artist ?? "";
  let effectiveAlbumName = row.AlbumName ?? "";

  const writePatch: MetadataWritePatch = {};

  if (isEmpty(row.Artist) && outcome.patch.Artist) {
    musicStore.setCell(
      SONGS_TABLE_ID,
      job.trackId,
      "Artist",
      outcome.patch.Artist,
    );
    effectiveArtist = outcome.patch.Artist;
    writePatch.Artist = outcome.patch.Artist;
  }

  if (isEmpty(row.AlbumName) && outcome.patch.AlbumName) {
    musicStore.setCell(
      SONGS_TABLE_ID,
      job.trackId,
      "AlbumName",
      outcome.patch.AlbumName,
    );
    effectiveAlbumName = outcome.patch.AlbumName;
    writePatch.AlbumName = outcome.patch.AlbumName;
  }

  if (
    !job.hasEmbeddedTitle &&
    outcome.patch.Title &&
    (isEmpty(row.Title) || row.Title === job.fallbackTitle)
  ) {
    musicStore.setCell(
      SONGS_TABLE_ID,
      job.trackId,
      "Title",
      outcome.patch.Title,
    );
    writePatch.Title = outcome.patch.Title;
  }

  if (outcome.recordingId && isEmpty(row.RecordingId)) {
    musicStore.setCell(
      SONGS_TABLE_ID,
      job.trackId,
      "RecordingId",
      outcome.recordingId,
    );
  }

  if (outcome.releaseId && isEmpty(row.ReleaseId)) {
    musicStore.setCell(
      SONGS_TABLE_ID,
      job.trackId,
      "ReleaseId",
      outcome.releaseId,
    );
  }

  if (
    isEmpty(row.AlbumId) &&
    !isEmpty(effectiveArtist) &&
    !isEmpty(effectiveAlbumName)
  ) {
    const albumId = await buildAlbumId({
      Artist: effectiveArtist,
      Album: effectiveAlbumName,
    });

    if (albumId !== "") {
      const existingAlbum = musicStore.getRow(ALBUMS_TABLE_ID, albumId) as
        AlbumMetadata | undefined;

      if (!existingAlbum) {
        musicStore.setRow(ALBUMS_TABLE_ID, albumId, {
          Title: effectiveAlbumName,
          Artist: effectiveArtist,
          Artwork: row.Artwork ?? "",
        });
      } else if (isEmpty(existingAlbum.Artwork) && !isEmpty(row.Artwork)) {
        musicStore.setCell(
          ALBUMS_TABLE_ID,
          albumId,
          "Artwork",
          row.Artwork ?? "",
        );
      } else if (isEmpty(row.Artwork) && existingAlbum.Artwork) {
        musicStore.setCell(
          SONGS_TABLE_ID,
          job.trackId,
          "Artwork",
          existingAlbum.Artwork,
        );
        usePlayerStore
          .getState()
          .updateCurrentTrackArtwork(job.trackId, existingAlbum.Artwork);
      }

      const latestRow = musicStore.getRow(SONGS_TABLE_ID, job.trackId) as
        SongMetadata | undefined;
      if (!latestRow) return;

      musicStore.setCell(SONGS_TABLE_ID, job.trackId, "AlbumId", albumId);
    }
  }

  // Artwork fetching (must precede TagLib block so its early return cannot skip it).
  try {
    const freshRow = musicStore.getRow(SONGS_TABLE_ID, job.trackId) as
      SongMetadata | undefined;
    if (!freshRow) return;

    const effectiveAlbumId = (freshRow.AlbumId ?? "").trim();
    let artworkHandled = false;

    if (isEmpty(freshRow.Artwork) && !isEmpty(effectiveAlbumId)) {
      const albumRow = musicStore.getRow(ALBUMS_TABLE_ID, effectiveAlbumId) as
        AlbumMetadata | undefined;
      if (albumRow && !isEmpty(albumRow.Artwork)) {
        const albumArtwork = albumRow.Artwork ?? "";
        musicStore.setCell(
          SONGS_TABLE_ID,
          job.trackId,
          "Artwork",
          albumArtwork,
        );
        usePlayerStore
          .getState()
          .updateCurrentTrackArtwork(job.trackId, albumArtwork);
        console.warn(
          `Cover art skipped for track ${job.trackId}: reused-album-art`,
        );
        artworkHandled = true;
      }
    }

    if (!artworkHandled && isEmpty(freshRow.Artwork)) {
      const outcomeReleaseId = (outcome.releaseId ?? "").trim();
      const effectiveReleaseId =
        (freshRow.ReleaseId ?? "").trim() || outcomeReleaseId;
      // The group only pairs with the release it was identified alongside.
      const effectiveGroupId =
        effectiveReleaseId === outcomeReleaseId
          ? (outcome.releaseGroupId ?? "").trim()
          : "";

      if (!UUID_PATTERN.test(effectiveReleaseId)) {
        console.warn(
          `Cover art skipped for track ${job.trackId}: no-release-id`,
        );
      } else {
        type FetchedArtwork = { bytes: Uint8Array; contentType: string };
        let fetched: FetchedArtwork | null = null;
        let releaseDefinitive404 = false;
        let releaseKnownMissing = false;
        let groupDefinitive404 = false;
        let groupErrored = false;
        let groupNoUsable = false;

        const fetchFromGroup = async (): Promise<FetchedArtwork | null> => {
          if (!UUID_PATTERN.test(effectiveGroupId)) {
            groupNoUsable = true;
            return null;
          }
          if (isKnownMissing(missingCoverArtReleaseGroupIds, effectiveGroupId)) {
            console.warn(
              `Cover art skipped for track ${job.trackId}: cached-missing`,
            );
            groupNoUsable = true;
            return null;
          }
          const groupResult = await withTransientRetry(() =>
            fetchCoverArt("release-group", effectiveGroupId, { size: 500 }),
          );
          if (!groupResult.ok) {
            console.warn(
              `Cover art fetch failed for track ${job.trackId} (release-group): ${groupResult.error.kind}` +
                `${groupResult.error.status !== undefined ? ` ${groupResult.error.status}` : ""} ${groupResult.error.message}`,
            );
            groupErrored = true;
            return null;
          }
          if (groupResult.data) {
            return groupResult.data;
          }
          markMissing(missingCoverArtReleaseGroupIds, effectiveGroupId);
          groupDefinitive404 = true;
          return null;
        };

        if (isKnownMissing(missingCoverArtReleaseIds, effectiveReleaseId)) {
          console.warn(
            `Cover art skipped for track ${job.trackId}: cached-missing`,
          );
          releaseKnownMissing = true;
          // Known-missing release: go straight to the group fallback.
          fetched = await fetchFromGroup();
        } else {
          const releaseResult = await withTransientRetry(() =>
            fetchCoverArt("release", effectiveReleaseId, { size: 500 }),
          );
          if (!releaseResult.ok) {
            console.warn(
              `Cover art fetch failed for track ${job.trackId} (release): ${releaseResult.error.kind}` +
                `${releaseResult.error.status !== undefined ? ` ${releaseResult.error.status}` : ""} ${releaseResult.error.message}`,
            );
            // Fall back to release-group without marking the release as 404.
            fetched = await fetchFromGroup();
          } else if (releaseResult.data) {
            fetched = releaseResult.data;
          } else {
            // Definitive release 404: record it even if the group fallback succeeds.
            markMissing(missingCoverArtReleaseIds, effectiveReleaseId);
            releaseDefinitive404 = true;
            fetched = await fetchFromGroup();
          }
        }

        if (
          (releaseDefinitive404 || releaseKnownMissing) &&
          !fetched &&
          !groupErrored &&
          (groupDefinitive404 || groupNoUsable)
        ) {
          console.warn(
            `Cover art skipped for track ${job.trackId}: 404-both`,
          );
        }

        if (fetched) {
          // Pre-write decision table, immediately before any write:
          // storeArtworkBytes performs File.write synchronously (no internal
          // await before it), so this check and the write stay adjacent.
          const preWriteTrack = musicStore.getRow(
            SONGS_TABLE_ID,
            job.trackId,
          ) as SongMetadata | undefined;
          if (!preWriteTrack) return;
          const preWriteAlbum = !isEmpty(effectiveAlbumId)
            ? (musicStore.getRow(ALBUMS_TABLE_ID, effectiveAlbumId) as
                AlbumMetadata | undefined)
            : undefined;
          const trackArtworkEmpty = isEmpty(preWriteTrack.Artwork);
          const albumArtwork = preWriteAlbum?.Artwork ?? "";
          const albumHasArtwork = !!preWriteAlbum && !isEmpty(albumArtwork);

          if (albumHasArtwork) {
            // Album already has artwork (e.g. stored by a concurrent
            // same-album import during our fetch): reuse it, never write
            // fetched bytes under the album key.
            if (trackArtworkEmpty) {
              musicStore.setCell(
                SONGS_TABLE_ID,
                job.trackId,
                "Artwork",
                albumArtwork,
              );
              usePlayerStore
                .getState()
                .updateCurrentTrackArtwork(job.trackId, albumArtwork);
              console.warn(
                `Cover art skipped for track ${job.trackId}: reused-album-art`,
              );
            }
          } else if (!trackArtworkEmpty) {
            // Track already has artwork, album does not: fill album from
            // track (no write) when the album row exists.
            if (preWriteAlbum) {
              musicStore.setCell(
                ALBUMS_TABLE_ID,
                effectiveAlbumId,
                "Artwork",
                preWriteTrack.Artwork ?? "",
              );
            }
          } else {
            // Track empty and album artwork empty-or-missing-row: only now
            // save the fetched bytes. Includes album-row-missing (write
            // under release/track key; post-write guard persists track only).
            const artworkPath = await storeArtworkBytes(
              fetched.bytes,
              fetched.contentType,
              effectiveAlbumId || effectiveReleaseId || job.trackId,
            );
            if (artworkPath) {
              const latestTrack = musicStore.getRow(
                SONGS_TABLE_ID,
                job.trackId,
              ) as SongMetadata | undefined;
              if (!latestTrack) return;
              if (isEmpty(latestTrack.Artwork)) {
                musicStore.setCell(
                  SONGS_TABLE_ID,
                  job.trackId,
                  "Artwork",
                  artworkPath,
                );
                usePlayerStore
                  .getState()
                  .updateCurrentTrackArtwork(job.trackId, artworkPath);
              }
              if (!isEmpty(effectiveAlbumId)) {
                const latestAlbum = musicStore.getRow(
                  ALBUMS_TABLE_ID,
                  effectiveAlbumId,
                ) as AlbumMetadata | undefined;
                if (latestAlbum && isEmpty(latestAlbum.Artwork)) {
                  musicStore.setCell(
                    ALBUMS_TABLE_ID,
                    effectiveAlbumId,
                    "Artwork",
                    artworkPath,
                  );
                }
              }
            }
          }
        }
      }
    }
  } catch (error) {
    console.warn(`Cover art fetching failed for track ${job.trackId}`, error);
  }

  // Embed artwork in the same write as any text fields below.
  {
    const latestArtworkRow = musicStore.getRow(SONGS_TABLE_ID, job.trackId) as
      SongMetadata | undefined;
    if (!latestArtworkRow) return;
    if (
      !job.hasEmbeddedArtwork &&
      !isEmpty(latestArtworkRow.Artwork) &&
      fileUri.split(/[?#]/)[0].toLowerCase().endsWith(".mp3")
    ) {
      // Defense in depth (#4): resolve the relative artwork path and only
      // attach a JPEG/PNG file that exists within the native 5 MiB limit.
      // On any failure, omit ArtworkPath (text fields still ride the write).
      try {
        const resolvedArtworkPath = resolveArtworkUri(
          latestArtworkRow.Artwork ?? "",
        );
        const artworkExtensionPath = resolvedArtworkPath
          .split(/[?#]/)[0]
          .toLowerCase();
        if (!/\.(?:jpe?g|png)$/.test(artworkExtensionPath)) {
          console.warn(
            `Skipping artwork embed for track ${job.trackId}: unsupported artwork extension`,
          );
        } else {
          const artworkFile = new File(resolvedArtworkPath);
          const artworkSize = artworkFile.size;
          if (
            !artworkFile.exists ||
            !(artworkSize > 0 && artworkSize <= 5 * 1024 * 1024)
          ) {
            console.warn(
              `Skipping artwork embed for track ${job.trackId}: artwork missing or invalid size`,
            );
          } else {
            writePatch.ArtworkPath = resolvedArtworkPath;
          }
        }
      } catch (error) {
        console.warn(
          `Skipping artwork embed for track ${job.trackId}: artwork pre-check failed`,
          error,
        );
      }
    }
  }

  if (Object.keys(writePatch).length > 0) {
    // Re-check existence (may have been deleted during album build).
    const latest = musicStore.getRow(SONGS_TABLE_ID, job.trackId) as
      SongMetadata | undefined;
    if (!latest) return;

    const player = usePlayerStore.getState();
    if (
      player.currentTrack?.id === job.trackId ||
      player.pendingTrackId === job.trackId
    ) {
      console.warn(`Skipping tag write-back for active track ${job.trackId}`);
      return;
    }

    try {
      const r = await MetadataModule.writeMetadata(fileUri, writePatch);
      if (r.written && r.message) {
        // Partial write: text saved, artwork skipped natively (#4 contract).
        console.warn(job.trackId, r.message);
      } else if (
        !r.written &&
        r.reason !== "unsupported-format" &&
        r.reason !== "no-changes"
      ) {
        console.warn(job.trackId, r.reason, r.message);
      }
    } catch (e) {
      console.warn(job.trackId, e);
    }
  }
};

const drain = async (): Promise<void> => {
  if (draining) return;
  draining = true;
  try {
    while (queue.length > 0) {
      const job = queue.shift() as TrackIdentificationJob;
      try {
        await processJob(job);
      } catch (error) {
        console.warn(
          `Fingerprint identification failed for track ${job.trackId}`,
          error,
        );
      } finally {
        activeTrackIds.delete(job.trackId);
      }
    }
  } finally {
    draining = false;
  }
};

export const enqueueTrackIdentification = (
  job: TrackIdentificationJob,
): void => {
  try {
    if (activeTrackIds.has(job.trackId)) return;
    activeTrackIds.add(job.trackId);
    queue.push(job);
    void drain();
  } catch (error) {
    console.warn(
      `Failed to enqueue fingerprint identification for track ${job.trackId}`,
      error,
    );
  }
};
