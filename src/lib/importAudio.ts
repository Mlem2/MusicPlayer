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
import { Alert } from "react-native";
import FingerprintModule from "../../modules/fingerprint-module/src/FingerprintModule";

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
      await handleChromaprintTest(destination.uri);
      let artworkPath: string | undefined;

      const albumId = await BuildAlbumId({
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
          if (!existing?.Artwork) {
            artworkPath = await storeArtwork(metadata.Artwork ?? "", albumId);
            musicStore.setCell(
              ALBUMS_TABLE_ID,
              albumId,
              "Artwork",
              artworkPath,
            );
          }
        } else {
          artworkPath = await storeArtwork(metadata.Artwork ?? "", albumId);

          musicStore.setRow(ALBUMS_TABLE_ID, albumId, {
            Artist: metadata.Artist ?? "",
            AlbumName: metadata.AlbumName ?? "",
            Artwork: artworkPath ?? "",
          });
        }
      }

      const trackID = Crypto.randomUUID();

      musicStore.setRow(SONGS_TABLE_ID, trackID, {
        Title: metadata.Title?.trim() || baseName,
        Artist: metadata.Artist ?? "",
        AlbumName: metadata.AlbumName ?? "",
        AlbumId: albumId ?? "",
        Artwork: artworkPath ?? "",
        File: `${IMPORTS_DIR}/${fileName}`,
      });
      imported++;
    } catch (error) {
      console.error(`Failed to import ${asset.name}`, error);
      failed++;
    }
  }

  return { canceled: false, imported, skipped, failed };
}

const normalizeAlbumKey = (key: string): string => {
  return key
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .normalize("NFC");
};

const BuildAlbumId = async ({
  Artist,
  Album,
}: {
  Artist: string;
  Album: string;
}) => {
  if (Artist === "" || Album === "") return "";
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    normalizeAlbumKey(Artist + Album),
  );
  console.log(digest);
  return digest;
};

const handleChromaprintTest = async (file: string) => {
  try {
    const result = await FingerprintModule.GetFingerprint(file, 0);
    console.log(result);
  } catch (error) {
    console.error(error);
  }
};
