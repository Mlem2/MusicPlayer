import "../global.css";

import { View } from "react-native";
import ListDisplay from "../components/ListDisplay";
import MiniPlayer from "../components/MiniPlayer";
import { Screen } from "../components/ui/Screen";
import { useRowIds } from "tinybase/ui-react";
import { STORE_ID } from "./PlaceholderData";
import { useEffect } from "react";
import { useQueueStore } from "../stateStore/useQueueStore";

export default function Music() {
  const rowIds = useRowIds("music", STORE_ID);

  useEffect(() => {
    useQueueStore.getState().setQueue(rowIds);
    console.log(useQueueStore.getState().getQueue());
  }, [rowIds]);

  return (
    <Screen>
      <View className="flex-1">
        <ListDisplay />
      </View>
      <MiniPlayer />
    </Screen>
  );
}
