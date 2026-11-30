import "../../global.css";

import { View } from "react-native";
import { useRouter } from "expo-router";
import ListDisplay from "../components/ListDisplay";
import MiniPlayer from "../components/MiniPlayer";
import { Screen } from "../components/ui/Screen";
import { IconButton } from "../components/ui/IconButton";
import { STitle } from "../components/ui/Text";
import { useRowIds } from "tinybase/ui-react";
import { initMusicStore, STORE_ID, SONGS_TABLE_ID } from "../lib/musicStore";
import { useEffect } from "react";
import { useQueueStore } from "../stateStore/useQueueStore";

export default function Music() {
  const router = useRouter();
  const rowIds = useRowIds(SONGS_TABLE_ID, STORE_ID);

  useEffect(() => {
    initMusicStore().then(() => {
      useQueueStore.getState().setQueue(rowIds);
    });
  }, [rowIds]);

  return (
    <Screen>
      <View className="flex-row items-center justify-between px-4 pb-1 pt-2">
        <STitle>Library</STitle>
        <IconButton
          name="plus"
          size={24}
          accessibilityLabel="Import music"
          onPress={() => router.navigate("/Import")}
        />
      </View>
      <View className="flex-1">
        <ListDisplay />
      </View>
      <MiniPlayer />
    </Screen>
  );
}
