import { createMergeableStore } from "tinybase";

export type MusicMetadata = { name: string; artist: string; file: string };

export const STORE_ID = "music";

export const createMusicStore = () =>
  createMergeableStore().setDefaultContent([
    {
      music: {
        "1": {
          name: "Learn TinyBase",
          artist: "",
          file: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
        },
        "2": { name: "Build an app", artist: "", file: "" },
      },
    },
    {},
  ]);
