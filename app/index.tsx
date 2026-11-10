import "../global.css";

import { View } from "react-native";
import ListDisplay from "../components/ListDisplay";
import MiniPlayer from "../components/MiniPlayer";
import { Screen } from "../components/ui/Screen";

export default function Music() {
  return (
    <Screen>
      <View className="flex-1">
        <ListDisplay />
      </View>
      <MiniPlayer />
    </Screen>
  );
}
