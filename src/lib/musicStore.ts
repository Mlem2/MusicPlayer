import { createStore } from "tinybase";
import { createReactNativeMmkvPersister } from "tinybase/persisters/persister-react-native-mmkv";
import { createMMKV } from "react-native-mmkv";
import { File, Paths } from "expo-file-system";

export type MusicMetadata = {
  Title: string;
  Artist?: string;
  AlbumName?: string;
  Artwork?: string;
  file: string;
};

export const STORE_ID = "music";
export const TABLE_ID = "music";

export const musicStore = createStore();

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
