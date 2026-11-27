import { View } from "react-native";
import { useEffect } from "react";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import { useSharedValue } from "react-native-reanimated";
import { ProgressSlider } from "./ui/ProgressSlider";
import { Surface } from "./ui/Surface";
import { SSubtitle, STitle } from "./ui/Text";
import { Artwork } from "./ui/Artwork";
import NextButton from "./ui/NextButton";
import PreviousButton from "./ui/PreviousButton";
import PauseButton from "./ui/PauseButton";

export default function MiniPlayer() {
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const duration = useSharedValue(0);
  const progress = useSharedValue(0);
  const minimumValue = useSharedValue(0);
  const cache = useSharedValue(0);

  useEffect(
    () =>
      usePlayerStore.subscribe((state) => {
        progress.value = state.progress;
        if (state.duration > 0) {
          duration.value = state.duration;
        }
      }),
    [duration, progress],
  );

  return (
    <Surface className="border-t border-washedBone/10 pb-3">
      <ProgressSlider
        progress={progress}
        cache={cache}
        minimumValue={minimumValue}
        maximumValue={duration}
      />
      <View className="mt-3 flex-row items-center px-4">
        <Artwork size={56} artworkBase64={currentTrack?.Artwork} />
        <View className="ml-3 flex-1 pr-3">
          <STitle numberOfLines={1} className="text-base font-bold">
            {currentTrack?.Title ?? "Nothing playing"}
          </STitle>
          <SSubtitle numberOfLines={1} className="mt-0.5">
            {currentTrack?.Artist ?? "Select a track"}
          </SSubtitle>
        </View>
        <View className="flex-row items-center gap-2">
          <PreviousButton size={26} />
          <PauseButton size={22} />
          <NextButton size={26} />
        </View>
      </View>
    </Surface>
  );
}
