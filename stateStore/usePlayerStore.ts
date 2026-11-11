import { create } from "zustand";
import AudioModule from "../modules/audio-module/src/AudioModule";
import { use } from "react";
import { useQueueStore } from "./useQueueStore";

export type PlayerTrack = {
  id: string;
  name: string;
  artist: string;
  file: string;
};

type PlayerState = {
  currentTrack: PlayerTrack | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  playTrack: (track: PlayerTrack) => void;
  play: () => void;
  pause: () => void;
  togglePlayPause: () => void;
  seek: (seconds: number) => void;
  setPlaybackState: (isPlaying: boolean) => void;
  setProgress: (position: number, duration: number) => void;
};

export const usePlayerStore = create<PlayerState>()((set, get) => ({
  currentTrack: null,
  isPlaying: false,
  progress: 0,
  duration: 0,

  playTrack: (track) => {
    set({
      currentTrack: track,
      isPlaying: true,
      progress: 0,
      duration: 0,
    });
    AudioModule.setupAudio(track.file);
    set({ duration: AudioModule.getAudioDuration() });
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
