import { Image, View } from "react-native";
import { AntDesign } from "@react-native-vector-icons/ant-design";
import colors from "../../theme/colors";

type ArtworkProps = {
  size?: number;
  className?: string;
  artworkBase64?: string;
};

function getArtworkUri(base64?: string): string | undefined {
  if (!base64) return undefined;

  // PNG Base64 strings always start with "iVBOR"; JPEGs start with "/9j/"
  const mimeType = base64.startsWith("iVBOR") ? "image/png" : "image/jpeg";
  return `data:${mimeType};base64,${base64}`;
}

export function Artwork({ size = 56, className, artworkBase64 }: ArtworkProps) {
  const artworkUri = getArtworkUri(artworkBase64);

  return (
    <View
      className={`items-center justify-center rounded-xl border border-washedBone/10 bg-overcastSteel ${className ?? ""}`}
      style={{ width: size, height: size }}
    >
      {!artworkUri ? (
        <AntDesign
          name="customer-service"
          size={size * 0.4}
          color={colors.smudgedAmber}
        />
      ) : (
        <Image
          className="rounded-xl"
          source={{ uri: artworkUri }}
          style={{ width: size, height: size }}
        />
      )}
    </View>
  );
}
