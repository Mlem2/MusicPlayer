import { create } from "zustand";
import AudioModule from "../../modules/audio-module/src/AudioModule";
import { resolveArtworkUri, resolveTrackUri } from "../lib/musicStore";
import { useQueueStore } from "./useQueueStore";

type PlayerTrack = {
  id: string;
  Title: string;
  Artist?: string;
  AlbumName?: string;
  Artwork?: string;
  File?: string;
};

type PlayerState = {
  currentTrack: PlayerTrack | null;
  pendingTrackId: string | null;
  isPlaying: boolean;
  progress: number;
  duration: number;
  playTrack: (track: PlayerTrack) => void;
  play: () => void;
  pause: () => void;
  togglePlayPause: () => void;
  seek: (seconds: number) => void;
  setTrackFromEvent: (
    name: string,
    artist: string,
    duration: number,
    albumName: string,
    artwork: string,
  ) => void;
  setPlaybackState: (isPlaying: boolean) => void;
  setProgress: (position: number, duration: number) => void;
  updateCurrentTrackArtwork: (trackId: string, artworkPath: string) => void;
};

export const usePlayerStore = create<PlayerState>()((set, get) => ({
  currentTrack: null,
  pendingTrackId: null,
  isPlaying: false,
  progress: 0,
  duration: 0,

  playTrack: (track) => {
    set({ pendingTrackId: track.id });
    try {
      AudioModule.setupAudio(resolveTrackUri(track.File ?? ""), {
        name: track.Title,
        artist: track.Artist ?? "",
        albumName: track.AlbumName ?? "",
        artwork: resolveArtworkUri(track.Artwork ?? ""),
      });
    } catch (e) {
      console.error(e);
    }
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

  setTrackFromEvent: (name, artist, duration, albumName, artwork) => {
    const trackId =
      get().pendingTrackId ?? useQueueStore.getState().getCurrentTrack() ?? "";
    if (trackId) {
      useQueueStore.getState().setCurrentTrackById(trackId);
    }
    set({
      currentTrack: {
        id: trackId,
        Title: name,
        Artist: artist,
        AlbumName: albumName,
        Artwork: artwork,
      },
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

  updateCurrentTrackArtwork: (trackId, artworkPath) => {
    if (!trackId || !artworkPath) return;
    const { currentTrack } = get();
    if (!currentTrack || currentTrack.id !== trackId) return;
    // Ephemeral only: store the resolved URI; TinyBase keeps the relative path.
    set({
      currentTrack: {
        ...currentTrack,
        Artwork: resolveArtworkUri(artworkPath),
      },
    });
  },
}));
