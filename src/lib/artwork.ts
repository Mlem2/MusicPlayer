import { Directory, File, Paths } from "expo-file-system";

const ARTWORK_DIR = "imports/artwork";

const getArtworkDirectory = () => {
  const directory = new Directory(Paths.document, ARTWORK_DIR);

  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  return directory;
};

const sniffExtension = (base64: string) => {
  const extType = base64.startsWith("iVBOR") ? ".png" : ".jpeg";
  return extType;
};

export const storeArtwork = async (artworkBase64: string, albumId: string) => {
  if (!artworkBase64.trim()) {
    return "";
  }

  const directory = getArtworkDirectory();

  const fileName = albumId + sniffExtension(artworkBase64);
  const file = new File(directory, fileName);
  file.write(artworkBase64, { encoding: "base64" });

  // Persist the relative path; resolve via resolveArtworkUri at read boundaries.
  return `${ARTWORK_DIR}/${fileName}`;
};

const extensionFromMagicBytes = (bytes: Uint8Array): string | null => {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return ".jpeg";
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return ".png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return ".webp";
  }
  return null;
};

const extensionFromContentType = (contentType: string): string | null => {
  const normalized = contentType.trim().toLowerCase().split(";")[0].trim();
  switch (normalized) {
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    case "image/jpeg":
      return ".jpeg";
    default:
      return null;
  }
};

export const storeArtworkBytes = async (
  bytes: Uint8Array,
  contentType: string,
  key: string,
): Promise<string> => {
  if (bytes.length === 0) {
    return "";
  }

  const extension =
    extensionFromMagicBytes(bytes) ??
    extensionFromContentType(contentType) ??
    ".jpeg";

  const directory = getArtworkDirectory();
  const fileName = key + extension;
  const file = new File(directory, fileName);
  // Synchronous write (no await before File.write): fingerprintQueue relies on check/write adjacency.
  file.write(bytes);

  // Persist the relative path; resolve via resolveArtworkUri at read boundaries.
  return `${ARTWORK_DIR}/${fileName}`;
};
