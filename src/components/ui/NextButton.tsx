import { useQueueStore } from "../../stateStore/useQueueStore";
import { IconButton } from "./IconButton";
import { useRow } from "tinybase/ui-react";
import { SongMetadata, SONGS_TABLE_ID, STORE_ID } from "../../lib/musicStore";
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
    SONGS_TABLE_ID,
    nextTrackId ?? "",
    STORE_ID,
  ) as Partial<SongMetadata>;

  const isDisabled = !nextTrackId || !row?.File;

  const handlePress = () => {
    if (!nextTrackId || !row?.File || !row.Title) return;

    usePlayerStore.getState().playTrack({
      id: nextTrackId,
      Title: row.Title,
      Artist: row.Artist,
      Artwork: row.Artwork,
      File: row.File,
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
