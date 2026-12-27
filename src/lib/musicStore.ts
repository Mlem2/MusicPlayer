import { createStore } from "tinybase";
import { createReactNativeMmkvPersister } from "tinybase/persisters/persister-react-native-mmkv";
import { createMMKV } from "react-native-mmkv";
import { File, Paths } from "expo-file-system";
import { schema } from "./schema";

export type SongMetadata = {
  Title: string;
  Artist: string;
  AlbumName: string;
  AlbumId: string;
  Artwork: string;
  File: string;
  RecordingId: string;
  ReleaseId: string;
  FingerprintHash: string;
};

export type AlbumMetadata = {
  Title: string;
  Artist: string;
  Artwork: string;
};

export const STORE_ID = "music";
export const SONGS_TABLE_ID = "tracks";
export const ALBUMS_TABLE_ID = "albums";

export const musicStore = createStore().setTablesSchema(schema);

const mmkv = createMMKV();

const musicPersister = createReactNativeMmkvPersister(
  musicStore,
  mmkv,
  STORE_ID,
  (error) => {
    console.log(`Persister error: ${error}`);
  },
);

let initialization: Promise<void>;

export const initMusicStore = async () => {
  initialization ??= (async () => {
    await musicPersister.load();
    await musicPersister.startAutoSave();
  })().catch((error) => {
    console.log(`Could not initialize persister: ${error}`);
  });

  return initialization;
};

export const resolveTrackUri = (file: string) => {
  if (file.startsWith("file://") || file.startsWith("/")) return file;
  return new File(Paths.document, file).uri;
};

/**
 * Resolves a persisted artwork reference to a usable URI at read/render/embed
 * boundaries. New artwork is stored relative (`imports/artwork/<file>`) and
 * resolved against `Paths.document` (so iOS sandbox UUID changes do not break
 * it); legacy absolute `file://`/`/` values and remote `http(s)://` values are
 * returned unchanged for backwards compatibility. Empty stays empty. If the
 * `File` construction throws (e.g. a corrupted legacy value), the stored
 * string is returned unchanged instead of crashing callers (UI render, etc.).
 */
export const resolveArtworkUri = (artwork: string): string => {
  if (!artwork) return artwork;
  if (
    artwork.startsWith("file://") ||
    artwork.startsWith("/") ||
    artwork.startsWith("http://") ||
    artwork.startsWith("https://")
  ) {
    return artwork;
  }
  try {
    return new File(Paths.document, artwork).uri;
  } catch {
    return artwork;
  }
};
