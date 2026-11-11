import { usePlayerStore } from "../../stateStore/usePlayerStore";
import { IconButton } from "./IconButton";

type PauseButtonProps = {
  size?: number;
};

export default function PauseButton({ size = 22 }: PauseButtonProps) {
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const hasTrack = usePlayerStore((state) => state.currentTrack !== null);

  return (
    <IconButton
      name={isPlaying ? "pause" : "caret-right"}
      size={size}
      variant="filled"
      disabled={!hasTrack}
      onPress={() => usePlayerStore.getState().togglePlayPause()}
    />
  );
}
