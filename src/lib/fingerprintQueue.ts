import {
  AlbumMetadata,
  ALBUMS_TABLE_ID,
  musicStore,
  resolveTrackUri,
  SONGS_TABLE_ID,
  SongMetadata,
} from "./musicStore";
import { buildAlbumId } from "./buildAlbumId";
import { identifyTrack } from "./identifyTrack";
import MetadataModule from "../../modules/metadata-module/src/MetadataModule";
import type { MetadataWritePatch } from "../../modules/metadata-module/src/MetadataModule.types";
import { usePlayerStore } from "../stateStore/usePlayerStore";

export type TrackIdentificationJob = {
  trackId: string;
  fileUri: string;
  hasEmbeddedTitle: boolean;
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
      }

      const latestRow = musicStore.getRow(SONGS_TABLE_ID, job.trackId) as
        SongMetadata | undefined;
      if (!latestRow) return;

      musicStore.setCell(SONGS_TABLE_ID, job.trackId, "AlbumId", albumId);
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
      if (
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
