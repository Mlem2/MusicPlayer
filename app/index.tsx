import { useStore } from "expo-router/build/global-state/useStore";
import { Button, Text, View } from "react-native";
import { MusicMetadata, Store, STORE_ID, useRow } from "./Store";

export default function Music() {
  const song = useRow("music", "1", STORE_ID);

  const handlePress = () => {
    console.log(song);
  };

  return (
    <View>
      <Text>"HELLOOOOO"</Text>
      <Button title="Test" onPress={handlePress} />
    </View>
  );
}
