import type { TablesSchema } from "tinybase";

export const schema = {
  tracks: {
    Title: { type: "string" },
    Artist: { type: "string", default: "" },
    AlbumName: { type: "string", default: "" },
    AlbumId: { type: "string", default: "" },
    Artwork: { type: "string", default: "" },
    File: { type: "string" },
    RecordingId: { type: "string", default: "" },
    ReleaseId: { type: "string", default: "" },
    FingerprintHash: { type: "string", default: "" },
  },
  albums: {
    Title: { type: "string", default: "" },
    Artist: { type: "string", default: "" },
    Artwork: { type: "string", default: "" },
  },
} satisfies TablesSchema;
