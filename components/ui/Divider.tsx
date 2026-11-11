import { View } from "react-native";

type DividerProps = { className?: string };

export function Divider({ className }: DividerProps) {
  return <View className={`h-px bg-washedBone/10 ${className ?? ""}`} />;
}
