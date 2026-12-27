// Define your exported module types here.

export type TrackMetadata = {
  Title?: string;
  Artist?: string;
  AlbumName?: string;
  Artwork?: string;
  File?: string;
};

export type MetadataWritePatch = {
  Title?: string;
  Artist?: string;
  AlbumName?: string;
  ArtworkPath?: string;
};

export type MetadataWriteReason =
  | "unsupported-format"
  | "no-changes"
  | "failed";

export type MetadataWriteResult = {
  written: boolean;
  reason?: MetadataWriteReason;
  // May be present with `written: true` for a partial write: text fields were
  // saved but artwork was skipped (e.g. "Artwork skipped: <reason>").
  message?: string;
};

export type MetadataModuleEvents = {};
