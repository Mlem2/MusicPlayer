import { View } from "react-native";
import { useEffect } from "react";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import { useSharedValue } from "react-native-reanimated";
import { ProgressSlider } from "./ui/ProgressSlider";
import { IconButton } from "./ui/IconButton";
import { Surface } from "./ui/Surface";
import { SSubtitle, STitle } from "./ui/Text";
import { Artwork } from "./ui/Artwork";

export default function MiniPlayer() {
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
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
    <Surface className="rounded-t-2xl border-t border-washedBone/10 px-4 pb-4 pt-3">
      <ProgressSlider
        progress={progress}
        cache={cache}
        minimumValue={minimumValue}
        maximumValue={duration}
      />
      <View className="mt-3 flex-row items-center">
        <Artwork size={56} />
        <View className="ml-3 flex-1 pr-3">
          <STitle numberOfLines={1} className="text-base font-bold">
            {currentTrack?.name ?? "Nothing playing"}
          </STitle>
          <SSubtitle numberOfLines={1} className="mt-0.5">
            {currentTrack?.artist ?? "Select a track"}
          </SSubtitle>
        </View>
        <View className="flex-row items-center gap-2">
          <IconButton name="step-backward" size={26} />
          <IconButton
            name={isPlaying ? "pause" : "caret-right"}
            size={22}
            variant="filled"
            onPress={() => usePlayerStore.getState().togglePlayPause()}
          />
          <IconButton name="step-forward" size={26} />
        </View>
      </View>
    </Surface>
  );
}
