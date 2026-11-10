import { Text as RNText, type TextProps } from "react-native";

const variants = {
  title: "text-washedBone text-4xl font-bold",
  subtitle: "text-washedBone/60 text-xl font-semibold",
  sTitle: "text-washedBone text-xl font-bold",
  sSubtitle: "text-washedBone/60 text-sm font-semibold",
  xsTitle: "text-washedBone text-sm font-bold",
  xsSubtitle: "text-washedBone/60 text-xs font-semibold",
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

export function STitle(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="sTitle" {...props} />;
}

export function SSubtitle(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="sSubtitle" {...props} />;
}

export function XSTitle(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="xsTitle" {...props} />;
}

export function XSSubtitle(props: Omit<ThemedTextProps, "variant">) {
  return <Text variant="xsSubtitle" {...props} />;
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
