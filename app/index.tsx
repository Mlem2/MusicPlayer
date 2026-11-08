import { Button, PermissionsAndroid, Platform, Text, TouchableOpacity, View } from "react-native";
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

  useEventListener(AudioModule, 'onPlaybackStateChange', ({ playbackState }) => {
    setPlaying(playbackState);
  });

  const ensureAudioPermission = async () => {
    if (Platform.OS !== "android") {
      return true;
    }

    const permission = Number(Platform.Version) >= 33
      ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO
      : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
    const result = await PermissionsAndroid.request(permission);
    return result === PermissionsAndroid.RESULTS.GRANTED;
  };

  const handleSelectPress = async () => {
    if (!(await ensureAudioPermission())) {
      return;
    }

    progress.value = 0;
    AudioModule.setupAudio(song.file);
    setPlaying(true);
  };

  const handlePlayPress = () => {
    AudioModule.playAudio();
  };

  const handlePausePress = () => {
    AudioModule.pauseAudio();
  }

  return (
    <View>
      <TouchableOpacity onPress={handleSelectPress}><Text>{song.name}</Text></TouchableOpacity>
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
