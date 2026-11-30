import { useQueueStore } from "../../stateStore/useQueueStore";
import { IconButton } from "./IconButton";
import { useRow } from "tinybase/ui-react";
import { SongMetadata, SONGS_TABLE_ID, STORE_ID } from "../../lib/musicStore";
import { usePlayerStore } from "../../stateStore/usePlayerStore";

const RESTART_THRESHOLD_SECONDS = 3;

type PreviousButtonProps = {
  size?: number;
};

export default function PreviousButton({ size = 26 }: PreviousButtonProps) {
  const prevTrackId = useQueueStore((state) =>
    state.currentIndex !== null && state.currentIndex - 1 >= 0
      ? state.queue[state.currentIndex - 1]
      : null,
  );
  const canRestart = usePlayerStore(
    (state) =>
      state.currentTrack !== null && state.progress > RESTART_THRESHOLD_SECONDS,
  );

  const row = useRow(
    SONGS_TABLE_ID,
    prevTrackId ?? "",
    STORE_ID,
  ) as Partial<SongMetadata>;

  const hasPrevTrack = Boolean(prevTrackId && row?.File);
  const isDisabled = !hasPrevTrack && !canRestart;

  const handlePress = () => {
    const { progress, seek, playTrack } = usePlayerStore.getState();

    if (progress > RESTART_THRESHOLD_SECONDS) {
      seek(0);
      return;
    }

    if (prevTrackId && row?.File && row.Title) {
      playTrack({
        id: prevTrackId,
        Title: row.Title,
        Artist: row.Artist,
        Artwork: row.Artwork,
        File: row.File,
      });
    }
  };

  return (
    <IconButton
      name="step-backward"
      size={size}
      disabled={isDisabled}
      onPress={handlePress}
    />
  );
}
