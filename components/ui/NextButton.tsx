import { useQueueStore } from "../../stateStore/useQueueStore";
import { IconButton } from "./IconButton";
import { useRow } from "tinybase/ui-react";
import { MusicMetadata, STORE_ID } from "../../app/PlaceholderData";
import { usePlayerStore } from "../../stateStore/usePlayerStore";

type NextButtonProps = {
  size?: number;
};

export default function NextButton({ size = 26 }: NextButtonProps) {
  const nextTrackId = useQueueStore((state) =>
    state.currentIndex !== null && state.currentIndex + 1 < state.queue.length
      ? state.queue[state.currentIndex + 1]
      : null,
  );

  const row = useRow(
    "music",
    nextTrackId ?? "",
    STORE_ID,
  ) as Partial<MusicMetadata>;

  const isDisabled = !nextTrackId || !row?.file;

  const handlePress = () => {
    if (!nextTrackId || !row?.file || !row.name || !row.artist) return;

    usePlayerStore.getState().playTrack({
      id: nextTrackId,
      name: row.name,
      artist: row.artist,
      file: row.file,
    });
  };

  return (
    <IconButton
      name="step-forward"
      size={size}
      disabled={isDisabled}
      onPress={handlePress}
    />
  );
}
