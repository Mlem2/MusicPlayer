import "../global.css";

import { Button, View } from "react-native";
import { useEffect } from "react";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import ListDisplay from "../components/ListDisplay";
import { usePlayerStore } from "../store/usePlayerStore";

export default function Music() {
  const progress = useSharedValue(0);
  const duration = useSharedValue(0);
  const minimum = useSharedValue(0);
  const cache = useSharedValue(0);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const togglePlayPause = usePlayerStore((state) => state.togglePlayPause);
  const seek = usePlayerStore((state) => state.seek);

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
    <View>
      <Button title={isPlaying ? "Pause" : "Play"} onPress={togglePlayPause} />
      <ListDisplay />
      <Slider
        progress={progress}
        cache={cache}
        minimumValue={minimum}
        maximumValue={duration}
        disableTrackFollow
        onSlidingComplete={seek}
      />
    </View>
  );
}
