import { Text, View } from "react-native";
import { Artwork } from "../components/ui/Artwork";
import { Subtitle, Title } from "../components/ui/Text";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import MainPlayerSlider from "../components/ui/MainPlayerSlider";
import { useSharedValue } from "react-native-reanimated";
import { useEffect } from "react";
import { IconButton } from "../components/ui/IconButton";

export default function MainPlayer() {
  const title = usePlayerStore((state) => state.currentTrack?.name);
  const artist = usePlayerStore((state) => state.currentTrack?.artist);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const duration = useSharedValue(1);
  const progress = useSharedValue(0);
  const minimumValue = useSharedValue(0);
  const cache = useSharedValue(0);
  const isScrubbing = useSharedValue(false);

  useEffect(
    () =>
      usePlayerStore.subscribe((state) => {
        if (isScrubbing.value) return;
        progress.value = state.progress;
        if (state.duration > 0) {
          duration.value = state.duration;
        }
      }),
    [duration, progress, isScrubbing],
  );

  return (
    <>
      <View className="items-center">
        <Artwork size={300} className="mt-20" />
        <View className="items-center">
          <Title className="mt-6">{title}</Title>
          <Subtitle>{artist}</Subtitle>
        </View>
      </View>
      <View className="mt-8 px-6">
        <MainPlayerSlider
          containerClassName="rounded-full h-2 ml-4 mr-4"
          progress={progress}
          maximumValue={duration}
          minimumValue={minimumValue}
          cache={cache}
          onSlidingComplete={(value) => usePlayerStore.getState().seek(value)}
          isScrubbing={isScrubbing}
        />
      </View>
      <View className="flex-row items-center gap-2 m-auto">
        <IconButton name="step-backward" size={64} />
        <IconButton
          name={isPlaying ? "pause" : "caret-right"}
          size={40}
          variant="filled"
          onPress={() => usePlayerStore.getState().togglePlayPause()}
        />
        <IconButton name="step-forward" size={64} />
      </View>
    </>
  );
}
