import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import { initMusicStore, musicStore, TABLE_ID } from "./musicStore";
import MetadataModule from "../../modules/metadata-module/src/MetadataModule";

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

      console.log(destination.uri);

      const metadata = await MetadataModule.getMetadata(destination.uri);

      console.log(metadata);

      musicStore.addRow(TABLE_ID, {
        Title: metadata.Title?.trim() || baseName,
        Artist: metadata.Artist === undefined ? "" : metadata.Artist,
        AlbumName: metadata.AlbumName === undefined ? "" : metadata.AlbumName,
        Artwork: metadata.Artwork === undefined ? "" : metadata.Artwork,
        file: `${IMPORTS_DIR}/${fileName}`,
      });
      imported++;
    } catch (error) {
      console.error(`Failed to import ${asset.name}`, error);
      failed++;
    }
  }

  return { canceled: false, imported, skipped, failed };
}
