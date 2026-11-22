import { createStore } from "tinybase";
import { createExpoSqlitePersister } from "tinybase/persisters/persister-expo-sqlite";
import { File, Paths } from "expo-file-system";
import { openDatabaseSync } from "expo-sqlite";

export type MusicMetadata = { name: string; artist?: string; file: string };

export const STORE_ID = "music";
export const TABLE_ID = "music";

export const musicStore = createStore();

const db = openDatabaseSync("music.db");

export const musicPersister = createExpoSqlitePersister(musicStore, db, {
  mode: "tabular",
  tables: {
    load: { music: TABLE_ID },
    save: { music: TABLE_ID },
  },
});

let initialization: Promise<void> | null = null;

export function initMusicStore() {
  initialization ??= (async () => {
    await musicPersister.startAutoLoad(); // really awaits the initial DB read
    musicPersister.startAutoSave(); // then start writing on changes
  })().catch((error) => {
    console.error("Failed to initialize TinyBase persistence", error);
  });

  return initialization;
}

export function resolveTrackUri(file: string) {
  return file.startsWith("file://") ? file : new File(Paths.document, file).uri;
}
