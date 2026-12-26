import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import {
  AlbumMetadata,
  ALBUMS_TABLE_ID,
  initMusicStore,
  musicStore,
  SONGS_TABLE_ID,
} from "./musicStore";
import MetadataModule from "../../modules/metadata-module/src/MetadataModule";
import * as Crypto from "expo-crypto";
import { storeArtwork } from "./artwork";
import { buildAlbumId } from "./buildAlbumId";
import {
  enqueueTrackIdentification,
  type TrackIdentificationJob,
} from "./fingerprintQueue";

const IMPORTS_DIR = "imports";

const AUDIO_MIME_TYPES = [
  "audio/mpeg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/wav",
  "audio/x-wav",
];

const ALLOWED_EXTENSIONS = new Set([".mp3", ".m4a", ".aac", ".wav"]);

export type ImportResult = {
  canceled: boolean;
  imported: number;
  skipped: number;
  failed: number;
};

const getImportsDirectory = () => {
  const directory = new Directory(Paths.document, IMPORTS_DIR);

  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  return directory;
};

const sanitizeFileName = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "track";

export async function pickAudioFiles(): Promise<ImportResult> {
  await initMusicStore();

  const result = await DocumentPicker.getDocumentAsync({
    type: AUDIO_MIME_TYPES,
    multiple: true,
    copyToCacheDirectory: true,
  });

  if (result.canceled) {
    return { canceled: true, imported: 0, skipped: 0, failed: 0 };
  }

  const directory = getImportsDirectory();
  const pendingJobs: TrackIdentificationJob[] = [];
  let imported = 0;
  let skipped = 0;
  let failed = 0;

  for (const [index, asset] of result.assets.entries()) {
    const extension = (asset.name.match(/\.[^.]+$/)?.[0] ?? "").toLowerCase();
    const baseName = extension
      ? asset.name.slice(0, -extension.length)
      : asset.name;

    if (!ALLOWED_EXTENSIONS.has(extension)) {
      skipped++;
      continue;
    }

    const fileName = `${Date.now()}-${index}-${sanitizeFileName(baseName)}${extension}`;
    const destination = new File(directory, fileName);

    try {
      await new File(asset.uri).copy(destination);

      const metadata = await MetadataModule.getMetadata(destination.uri);
      let artworkPath: string | undefined;

      const albumId = await buildAlbumId({
        Artist: metadata.Artist ?? "",
        Album: metadata.AlbumName ?? "",
      });

      if (albumId !== "") {
        const existing = musicStore.getRow(
          ALBUMS_TABLE_ID,
          albumId,
        ) as AlbumMetadata;
        artworkPath = existing?.Artwork ?? undefined;

        if (existing) {
          if (!existing?.Artwork && metadata.Artwork?.trim()) {
            artworkPath = await storeArtwork(metadata.Artwork ?? "", albumId);
            musicStore.setCell(
              ALBUMS_TABLE_ID,
              albumId,
              "Artwork",
              artworkPath,
            );
          }
        } else {
          if (metadata.Artwork?.trim()) {
            artworkPath = await storeArtwork(metadata.Artwork ?? "", albumId);
          }

          musicStore.setRow(ALBUMS_TABLE_ID, albumId, {
            Artist: metadata.Artist ?? "",
            Title: metadata.AlbumName ?? "",
            Artwork: artworkPath ?? "",
          });
        }
      }

      const trackID = Crypto.randomUUID();
      const title = metadata.Title?.trim() || baseName;

      musicStore.setRow(SONGS_TABLE_ID, trackID, {
        Title: title,
        Artist: metadata.Artist ?? "",
        AlbumName: metadata.AlbumName ?? "",
        AlbumId: albumId ?? "",
        Artwork: artworkPath ?? "",
        File: `${IMPORTS_DIR}/${fileName}`,
        RecordingId: "",
        ReleaseId: "",
        FingerprintHash: "",
      });
      imported++;
      pendingJobs.push({
        trackId: trackID,
        fileUri: destination.uri,
        hasEmbeddedTitle: Boolean(metadata.Title?.trim()),
        hasEmbeddedArtwork: Boolean(metadata.Artwork?.trim()),
        fallbackTitle: title,
      });
    } catch (error) {
      console.error(`Failed to import ${asset.name}`, error);
      failed++;
    }
  }

  // Enqueue after the import loop so file copies / metadata reads do not
  // overlap with native Chromaprint fingerprinting in a batch.
  for (const job of pendingJobs) {
    enqueueTrackIdentification(job);
  }

  return { canceled: false, imported, skipped, failed };
}
