import { Text as RNText, type TextProps } from "react-native";

const variants = {
  title: "text-washedBone text-xl font-bold",
  subtitle: "text-washedBone/60 text-sm font-semibold",
  body: "text-washedBone text-base",
  caption: "text-washedBone/60 text-xs",
  accent: "text-smudgedAmber text-sm font-semibold",
} as const;

type Variant = keyof typeof variants;

type ThemedTextProps = TextProps & { variant?: Variant };

export function Text({
  variant = "body",
  className,
  ...props
}: ThemedTextProps) {
  return (
    <RNText className={`${variants[variant]} ${className ?? ""}`} {...props} />
  );
}

export function Title(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="title" {...props} />;
}

export function Subtitle(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="subtitle" {...props} />;
}

export function Body(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="body" {...props} />;
}

export function Caption(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="caption" {...props} />;
}

export function AccentText(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="accent" {...props} />;
}
