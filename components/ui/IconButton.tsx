import type { ComponentProps } from "react";
import { Pressable, type PressableProps } from "react-native";
import { AntDesign } from "@react-native-vector-icons/ant-design";
import colors from "../../theme/colors";

const variantClasses = {
  ghost: "p-2 rounded-full active:opacity-60",
  filled: "p-3 rounded-full bg-smudgedAmber active:opacity-80",
} as const;

const variantColors = {
  ghost: colors.washedBone,
  filled: colors.fadedCharcoal,
} as const;

type IconButtonProps = Omit<PressableProps, "children"> & {
  name: ComponentProps<typeof AntDesign>["name"];
  size?: number;
  color?: string;
  variant?: keyof typeof variantClasses;
};

export function IconButton({
  name,
  size = 28,
  color,
  variant = "ghost",
  className,
  disabled,
  ...props
}: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      disabled={disabled}
      className={`items-center justify-center ${variantClasses[variant]} ${disabled ? "opacity-40" : ""} ${className ?? ""}`}
      {...props}
    >
      <AntDesign
        name={name}
        size={size}
        color={color ?? variantColors[variant]}
      />
    </Pressable>
  );
}
