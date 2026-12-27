import FingerprintModule from "../../modules/fingerprint-module/src/FingerprintModule";
import {
  getMusicBrainzRecording,
  isFingerprintApiConfigured,
  lookupAcoustId,
  withTransientRetry,
  type AcoustIdRecording,
} from "./fingerprintApi";

export const ACOUSTID_MATCH_THRESHOLD = 0.85;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type IdentifyCandidate = {
  title: string;
  artist: string;
  albumName: string;
  recordingId: string;
  releaseId: string;
  releaseGroupId: string;
};

export type IdentifyPatch = {
  Title?: string;
  Artist?: string;
  AlbumName?: string;
};

export type IdentifySkipReason =
  | "no-results"
  | "below-threshold"
  | "musicbrainz-fallback";

/**
 * Structured reason a candidate was skipped or degraded:
 * - `"no-results"`: no candidate recording at all from AcoustID.
 * - `"below-threshold"`: best score non-finite or below ACOUSTID_MATCH_THRESHOLD.
 * - `"musicbrainz-fallback"`: matched outcome built from the AcoustID-only
 *   candidate (non-UUID AcoustID id, or MusicBrainz lookup failed).
 */
export type IdentifyOutcome = {
  fingerprintHash: string;
  matched: boolean;
  score?: number;
  patch: IdentifyPatch;
  recordingId: string;
  releaseId: string;
  releaseGroupId: string;
  error?: { kind: string; message: string; status?: number };
  warning?: string;
  skipReason?: IdentifySkipReason;
};

export type IdentifyTrackInput = {
  fileUri: string;
  current: { Title: string; Artist: string; AlbumName: string };
  hasEmbeddedTitle: boolean;
};

type IdentifyError = NonNullable<IdentifyOutcome["error"]>;

const isUuid = (id: string | undefined | null): boolean =>
  UUID_PATTERN.test(id ?? "");

const noMatch = (
  fingerprintHash: string,
  error?: IdentifyError,
  skipReason?: IdentifySkipReason,
): IdentifyOutcome => ({
  fingerprintHash,
  matched: false,
  patch: {},
  recordingId: "",
  releaseId: "",
  releaseGroupId: "",
  ...(error ? { error } : {}),
  ...(skipReason ? { skipReason } : {}),
});

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Unknown error";

const trimmed = (value: string | undefined | null): string =>
  (value ?? "").trim();

const buildPatch = (
  input: IdentifyTrackInput,
  candidate: IdentifyCandidate,
): IdentifyPatch => {
  const patch: IdentifyPatch = {};

  const artist = trimmed(candidate.artist);
  if (!trimmed(input.current.Artist) && artist) {
    patch.Artist = artist;
  }

  const albumName = trimmed(candidate.albumName);
  if (!trimmed(input.current.AlbumName) && albumName) {
    patch.AlbumName = albumName;
  }

  const title = trimmed(candidate.title);
  if (!input.hasEmbeddedTitle && title) {
    patch.Title = title;
  }

  return patch;
};

const candidateFromAcoustId = (
  recording: AcoustIdRecording,
): IdentifyCandidate => ({
  title: recording.title ?? "",
  artist: (recording.artists ?? []).join(", "),
  albumName: "",
  recordingId: recording.id ?? "",
  releaseId: "",
  releaseGroupId: "",
});

export async function identifyTrack(
  input: IdentifyTrackInput,
): Promise<IdentifyOutcome> {
  if (!isFingerprintApiConfigured()) {
    return noMatch("", {
      kind: "not-configured",
      message: "EXPO_PUBLIC_API_BASE_URL is not set",
    });
  }

  let fingerprintHash = "";
  let fingerprint = "";
  let duration = 0;
  try {
    const fingerprintResult = await FingerprintModule.GetFingerprint(
      input.fileUri,
      0,
    );
    fingerprintHash = fingerprintResult?.hash ?? "";
    fingerprint = fingerprintResult?.fingerprint ?? "";
    duration = fingerprintResult?.duration ?? 0;
  } catch (error) {
    return noMatch("", { kind: "fingerprint", message: errorMessage(error) });
  }

  if (
    !Number.isFinite(duration) ||
    duration <= 0 ||
    !fingerprint ||
    !fingerprint.trim()
  ) {
    return noMatch(fingerprintHash, {
      kind: "invalid-fingerprint",
      message: "Invalid fingerprint or duration",
    });
  }

  const lookup = await withTransientRetry(() =>
    lookupAcoustId({ fingerprint, duration }),
  );
  if (!lookup.ok) {
    return noMatch(fingerprintHash, {
      kind: lookup.error.kind,
      message: lookup.error.message,
      ...(lookup.error.status !== undefined
        ? { status: lookup.error.status }
        : {}),
    });
  }

  let best: { recording: AcoustIdRecording; score: number } | null = null;
  for (const result of lookup.data.results ?? []) {
    for (const recording of result.recordings ?? []) {
      if (!recording.id) continue;
      if (
        !best ||
        result.score > best.score ||
        (result.score === best.score &&
          isUuid(recording.id) &&
          !isUuid(best.recording.id))
      ) {
        best = { recording, score: result.score };
      }
    }
  }

  if (!best) {
    return noMatch(fingerprintHash, undefined, "no-results");
  }

  if (
    !Number.isFinite(best.score) ||
    !(best.score >= ACOUSTID_MATCH_THRESHOLD)
  ) {
    return noMatch(fingerprintHash, undefined, "below-threshold");
  }

  const acoustidId = best.recording.id;
  let candidate: IdentifyCandidate;
  let warning: string | undefined;
  let skipReason: IdentifySkipReason | undefined;

  if (isUuid(acoustidId)) {
    const mb = await withTransientRetry(() =>
      getMusicBrainzRecording(acoustidId),
    );
    if (mb.ok) {
      candidate = {
        title: mb.data.title ?? "",
        artist:
          trimmed(mb.data.artistCredit) ||
          (mb.data.artists ?? []).join(", "),
        albumName: mb.data.album?.title ?? "",
        recordingId: mb.data.id || acoustidId,
        releaseId: mb.data.album?.releaseId ?? "",
        releaseGroupId: mb.data.album?.releaseGroupId ?? "",
      };
    } else {
      warning = `MusicBrainz lookup failed (${mb.error.kind}${
        mb.error.status !== undefined ? ` ${mb.error.status}` : ""
      }): ${mb.error.message}`;
      candidate = candidateFromAcoustId(best.recording);
      skipReason = "musicbrainz-fallback";
    }
  } else {
    candidate = candidateFromAcoustId(best.recording);
    skipReason = "musicbrainz-fallback";
  }

  return {
    fingerprintHash,
    matched: true,
    score: best.score,
    patch: buildPatch(input, candidate),
    recordingId: candidate.recordingId,
    releaseId: candidate.releaseId,
    releaseGroupId: candidate.releaseGroupId,
    ...(warning ? { warning } : {}),
    ...(skipReason ? { skipReason } : {}),
  };
}
