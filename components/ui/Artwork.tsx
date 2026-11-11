import { View } from "react-native";
import { AntDesign } from "@react-native-vector-icons/ant-design";
import colors from "../../theme/colors";

type ArtworkProps = {
  size?: number;
  className?: string;
};

export function Artwork({ size = 56, className }: ArtworkProps) {
  return (
    <View
      className={`items-center justify-center rounded-xl border border-washedBone/10 bg-overcastSteel ${className ?? ""}`}
      style={{ width: size, height: size }}
    >
      <AntDesign
        name="customer-service"
        size={size * 0.4}
        color={colors.smudgedAmber}
      />
    </View>
  );
}
