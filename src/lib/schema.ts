import type { TablesSchema } from "tinybase";

export const schema = {
  tracks: {
    Title: { type: "string" },
    Artist: { type: "string", default: "" },
    AlbumName: { type: "string", default: "" },
    AlbumId: { type: "string", default: "" },
    Artwork: { type: "string", default: "" },
    File: { type: "string" },
  },
  albums: {
    Title: { type: "string", default: "" },
    Artist: { type: "string", default: "" },
    Artwork: { type: "string", default: "" },
    Year: { type: "string", default: "" },
  },
} satisfies TablesSchema;
