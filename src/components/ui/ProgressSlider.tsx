import type { ComponentProps } from "react";
import { Slider } from "./Slider";
import colors from "../../theme/colors";

type ProgressSliderProps = ComponentProps<typeof Slider>;

export function ProgressSlider({
  className = "h-[2px]",
  theme,
  ...props
}: ProgressSliderProps) {
  return (
    <Slider
      className={className}
      theme={{
        minimumTrackTintColor: colors.smudgedAmber,
        maximumTrackTintColor: colors.overcastSteel,
        ...theme,
      }}
      renderThumb={() => null}
      disableTapEvent
      disableTrackPress
      {...props}
    />
  );
}
