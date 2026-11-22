import type { PropsWithChildren } from "react";
import { View, type ViewProps } from "react-native";

type ScreenProps = PropsWithChildren<ViewProps>;

export function Screen({ className, children, ...props }: ScreenProps) {
  return (
    <View
      className={`flex-1 bg-fadedCharcoal ${className ?? ""}`}
      {...props}
    >
      {children}
    </View>
  );
}
