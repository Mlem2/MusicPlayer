import * as Crypto from "expo-crypto";

const normalizeAlbumKey = (key: string): string => {
  return key
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .normalize("NFC");
};

export const buildAlbumId = async ({
  Artist,
  Album,
}: {
  Artist: string;
  Album: string;
}): Promise<string> => {
  if (Artist === "" || Album === "") return "";
  if (normalizeAlbumKey(Artist) === "" || normalizeAlbumKey(Album) === "") {
    return "";
  }
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    normalizeAlbumKey(Artist + Album),
  );
};
