import "../global.css";

import { Button, View } from "react-native";
import AudioModule from "../modules/audio-module/src/AudioModule";
import { useState } from "react";
import { Slider } from "react-native-awesome-slider";
import { useSharedValue } from "react-native-reanimated";
import { useEventListener } from "expo";
import ListDisplay from "../components/ListDisplay";

export default function Music() {
  const progress = useSharedValue(0);
  const duration = useSharedValue(0);
  const minimum = useSharedValue(0);
  const cache = useSharedValue(0);
  const [playing, setPlaying] = useState<boolean>(false);

  useEventListener(
    AudioModule,
    "onProgressUpdate",
    ({ currentTime, duration: totalDuration }) => {
      progress.value = currentTime;
      if (totalDuration > 0) {
        duration.value = totalDuration;
      }
    },
  );

  useEventListener(
    AudioModule,
    "onPlaybackStateChange",
    ({ playbackState }) => {
      setPlaying(playbackState);
    },
  );

  const handlePlayPress = () => {
    AudioModule.playAudio();
  };

  const handlePausePress = () => {
    AudioModule.pauseAudio();
  };

  return (
    <View>
      {!playing ? (
        <Button title="Play" onPress={handlePlayPress} />
      ) : (
        <Button title="Pause" onPress={handlePausePress} />
      )}
      <ListDisplay />
      <Slider
        progress={progress}
        cache={cache}
        minimumValue={minimum}
        maximumValue={duration}
        disableTrackFollow
        onSlidingComplete={(value) => AudioModule.seekAudio(value)}
      />
    </View>
  );
}
