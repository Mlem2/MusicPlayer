import { Button, Text, View } from "react-native";
import { MusicMetadata, STORE_ID, useRow } from "./Store";
import AudioModule from "../modules/audio-module/src/AudioModule";
import { useState } from "react";
import { Slider } from 'react-native-awesome-slider';
import { useSharedValue } from "react-native-reanimated";
import { useEventListener } from "expo";

export default function Music() {
  const progress = useSharedValue(0);
  const duration = useSharedValue(0);
  const minimum = useSharedValue(0);
  const cache = useSharedValue(0);
  const song = useRow("music", "1", STORE_ID) as MusicMetadata;
  const [playing, setPlaying] = useState<boolean>(false);

  useEventListener(AudioModule, 'onProgressUpdate', ({ currentTime, duration: totalDuration }) => {
    progress.value = currentTime;
    if (totalDuration > 0) {
      duration.value = totalDuration;
    }
  });

  const handlePlayPress = () => {
    progress.value = 0;
    AudioModule.playAudio(song.file);
    setPlaying(true);
    console.log(song);
  };

  const handlePausePress = () => {
    setPlaying(false);
    AudioModule.pauseAudio();
  }

  return (
    <View>
      <Text>"HELLOOOOO"</Text>
      {!playing ? <Button title="Play" onPress={handlePlayPress} /> : <Button title="Pause" onPress={handlePausePress} />}
      <Slider progress={progress}
            cache={cache}
            minimumValue={minimum}
            maximumValue={duration}
            disableTrackFollow
            onSlidingComplete={(value) => AudioModule.seekAudio(value)}
             />
    </View>
  );
}
