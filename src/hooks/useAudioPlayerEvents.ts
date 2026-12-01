import { useEventListener } from "expo";
import AudioModule from "../../modules/audio-module/src/AudioModule";
import { usePlayerStore } from "../stateStore/usePlayerStore";
import { useQueueStore } from "../stateStore/useQueueStore";
import { musicStore, SongMetadata, SONGS_TABLE_ID } from "../lib/musicStore";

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

    const row = musicStore.getRow(SONGS_TABLE_ID, nextTrackId) as
      SongMetadata | undefined;
    if (row?.File) {
      usePlayerStore.getState().playTrack({
        id: nextTrackId,
        ...row,
      });
    }
  });
}
