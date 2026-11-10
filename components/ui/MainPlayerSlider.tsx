import type { ComponentProps } from "react";
import { Slider } from "./Slider";
import colors from "../../theme/colors";

type MainPlayerSliderProps = ComponentProps<typeof Slider>;

export default function MainPlayerSlider({
  className,
  containerClassName = "h-4",
  theme,
  ...props
}: MainPlayerSliderProps) {
  return (
    <Slider
      className={className}
      containerClassName={containerClassName}
      theme={{
        minimumTrackTintColor: colors.smudgedAmber,
        maximumTrackTintColor: colors.overcastSteel,
        ...theme,
      }}
      {...props}
    />
  );
}
