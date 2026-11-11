import { Pressable } from "react-native";
import { useQueueStore } from "../../stateStore/useQueueStore";
import { IconButton } from "./IconButton";
import { useRow } from "tinybase/ui-react";
import { MusicMetadata, STORE_ID } from "../../app/PlaceholderData";
import { usePlayerStore } from "../../stateStore/usePlayerStore";

export default function NextButton() {
  const row = useRow(
    "music",
    useQueueStore.getState().getNextTrack(),
    STORE_ID,
  ) as MusicMetadata;

  const handlePress = () => {
    if (row) {
      console.log(useQueueStore.getState().getNextTrack());
      usePlayerStore.getState().playTrack({
        id: useQueueStore.getState().getNextTrack(),
        ...row,
      });
    }
  };

  return <IconButton name="step-forward" size={26} onPress={handlePress} />;
}
