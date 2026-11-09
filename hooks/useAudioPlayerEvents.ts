import { useEventListener } from "expo";
import AudioModule from "../modules/audio-module/src/AudioModule";
import { usePlayerStore } from "../store/usePlayerStore";

export function useAudioPlayerEvents() {
  useEventListener(
    AudioModule,
    "onProgressUpdate",
    ({ currentTime, duration }) => {
      usePlayerStore.getState().setProgress(currentTime, duration);
    },
  );

  useEventListener(
    AudioModule,
    "onPlaybackStateChange",
    ({ playbackState }) => {
      usePlayerStore.getState().setPlaybackState(playbackState);
    },
  );
}
