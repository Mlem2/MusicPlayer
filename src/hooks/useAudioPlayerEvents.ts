import { useEventListener } from "expo";
import AudioModule from "../../modules/audio-module/src/AudioModule";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import { useQueueStore } from "../stateStore/useQueueStore";
import { musicStore, MusicMetadata } from "../lib/musicStore";

export function useAudioPlayerEvents() {
  useEventListener(
    AudioModule,
    "onTrackChange",
    ({ name, artist, duration, albumName, artwork }) => {
      usePlayerStore
        .getState()
        .setTrackFromEvent(name, artist, duration, albumName, artwork);
    },
  );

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

  useEventListener(AudioModule, "onTrackFinish", () => {
    const nextTrackId = useQueueStore.getState().getNextTrack();
    if (!nextTrackId) return;

    const row = musicStore.getRow("music", nextTrackId) as
      MusicMetadata | undefined;
    if (row?.file) {
      usePlayerStore.getState().playTrack({
        id: nextTrackId,
        ...row,
      });
    }
  });
}
