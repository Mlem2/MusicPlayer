import { useStore } from "expo-router/build/global-state/useStore";
import { Button, Text, View } from "react-native";
import { MusicMetadata, Store, STORE_ID, useRow } from "./Store";
import MyAudio from "./";
import AudioModule from "../modules/audio-module/src/AudioModule";

export default function Music() {
  const song = useRow("music", "1", STORE_ID) as MusicMetadata;

  const handlePress = () => {
    AudioModule.playAudio(song.file);
    console.log(song);
  };

  return (
    <View>
      <Text>"HELLOOOOO"</Text>
      <Button title="Test" onPress={handlePress} />
    </View>
  );
}
