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
  const directory = getArtworkDirectory();

  const file = new File(directory, albumId + sniffExtension(artworkBase64));
  file.write(artworkBase64, { encoding: "base64" });

  return file.uri;
};
