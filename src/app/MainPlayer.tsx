import { View } from "react-native";
import { Artwork } from "../components/ui/Artwork";
import { Subtitle, Title } from "../components/ui/Text";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import MainPlayerSlider from "../components/ui/MainPlayerSlider";
import { useSharedValue } from "react-native-reanimated";
import { useEffect } from "react";
import PreviousButton from "../components/ui/PreviousButton";
import PauseButton from "../components/ui/PauseButton";
import NextButton from "../components/ui/NextButton";

export default function MainPlayer() {
  const currentTrack = usePlayerStore((state) => state.currentTrack);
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
        <Artwork
          size={300}
          className="mt-20"
          artworkBase64={currentTrack?.Artwork}
        />
        <View className="items-center">
          <Title className="mt-6">{currentTrack?.Title}</Title>
          <Subtitle>{currentTrack?.Artist}</Subtitle>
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
        <PreviousButton size={64} />
        <PauseButton size={40} />
        <NextButton size={64} />
      </View>
    </>
  );
}
