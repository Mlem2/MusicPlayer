import { Image, View } from "react-native";
import { AntDesign } from "@react-native-vector-icons/ant-design";
import colors from "../../theme/colors";
import { resolveArtworkUri } from "../../lib/musicStore";

type ArtworkProps = {
  size?: number;
  className?: string;
  artworkPath?: string;
};

export function Artwork({ size = 56, className, artworkPath }: ArtworkProps) {
  const resolvedArtworkPath = artworkPath
    ? resolveArtworkUri(artworkPath)
    : artworkPath;
  return (
    <View
      className={`items-center justify-center rounded-xl border border-washedBone/10 bg-overcastSteel ${className ?? ""}`}
      style={{ width: size, height: size }}
    >
      {!resolvedArtworkPath ? (
        <AntDesign
          name="customer-service"
          size={size * 0.4}
          color={colors.smudgedAmber}
        />
      ) : (
        <Image
          className="rounded-xl"
          source={{ uri: resolvedArtworkPath }}
          style={{ width: size, height: size }}
        />
      )}
    </View>
  );
}
