import type { ComponentProps, ComponentType } from "react";
import { cssInterop } from "nativewind";
import { Slider as AwesomeSlider } from "react-native-awesome-slider";

type SliderProps = ComponentProps<typeof AwesomeSlider> & {
  className?: string;
  containerClassName?: string;
};

export const Slider = cssInterop(AwesomeSlider, {
  className: "style",
  containerClassName: "containerStyle",
}) as ComponentType<SliderProps>;
