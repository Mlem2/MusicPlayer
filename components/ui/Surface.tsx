import type { PropsWithChildren } from "react";
import { View, type ViewProps } from "react-native";

type SurfaceProps = PropsWithChildren<ViewProps>;

export function Surface({ className, children, ...props }: SurfaceProps) {
  return (
    <View className={`bg-overcastSteel ${className ?? ""}`} {...props}>
      {children}
    </View>
  );
}
