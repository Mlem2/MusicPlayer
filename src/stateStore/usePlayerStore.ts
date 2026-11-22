import { create } from "zustand";
import AudioModule from "../../modules/audio-module/src/AudioModule";
import { resolveTrackUri } from "../lib/musicStore";
import { useQueueStore } from "./useQueueStore";

export type PlayerTrack = {
  id: string;
  name: string;
  artist?: string;
  file: string;
};

export type ActiveTrack = {
  id: string;
  name: string;
  artist: string;
};

type PlayerState = {
  currentTrack: ActiveTrack | null;
  pendingTrackId: string | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  playTrack: (track: PlayerTrack) => void;
  play: () => void;
  pause: () => void;
  togglePlayPause: () => void;
  seek: (seconds: number) => void;
  setTrackFromEvent: (name: string, artist: string, duration: number) => void;
  setPlaybackState: (isPlaying: boolean) => void;
  setProgress: (position: number, duration: number) => void;
};

export const usePlayerStore = create<PlayerState>()((set, get) => ({
  currentTrack: null,
  pendingTrackId: null,
  isPlaying: false,
  progress: 0,
  duration: 0,

  playTrack: (track) => {
    set({ pendingTrackId: track.id });
    AudioModule.setupAudio(resolveTrackUri(track.file), {
      name: track.name,
      artist: track.artist ?? "",
    });
  },

  play: () => {
    AudioModule.playAudio();
  },

  pause: () => {
    AudioModule.pauseAudio();
  },

  togglePlayPause: () => {
    if (get().isPlaying) {
      get().pause();
    } else {
      get().play();
    }
  },

  seek: (seconds) => {
    set({ progress: seconds });
    AudioModule.seekAudio(seconds);
  },

  setTrackFromEvent: (name, artist, duration) => {
    const trackId =
      get().pendingTrackId ?? useQueueStore.getState().getCurrentTrack() ?? "";
    if (trackId) {
      useQueueStore.getState().setCurrentTrackById(trackId);
    }
    set({
      currentTrack: { id: trackId, name, artist },
      pendingTrackId: null,
      progress: 0,
      duration,
    });
  },

  setPlaybackState: (isPlaying) => {
    set({ isPlaying });
  },

  setProgress: (progress, duration) => {
    set((state) => ({
      progress,
      duration: duration > 0 ? duration : state.duration,
    }));
  },
}));
