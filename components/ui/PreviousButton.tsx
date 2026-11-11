import { useQueueStore } from "../../stateStore/useQueueStore";
import { IconButton } from "./IconButton";
import { useRow } from "tinybase/ui-react";
import { MusicMetadata, STORE_ID } from "../../app/PlaceholderData";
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
    "music",
    prevTrackId ?? "",
    STORE_ID,
  ) as Partial<MusicMetadata>;

  const hasPrevTrack = Boolean(prevTrackId && row?.file);
  const isDisabled = !hasPrevTrack && !canRestart;

  const handlePress = () => {
    const { progress, seek, playTrack } = usePlayerStore.getState();

    if (progress > RESTART_THRESHOLD_SECONDS) {
      seek(0);
      return;
    }

    if (prevTrackId && row?.file && row.name && row.artist) {
      playTrack({
        id: prevTrackId,
        name: row.name,
        artist: row.artist,
        file: row.file,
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
