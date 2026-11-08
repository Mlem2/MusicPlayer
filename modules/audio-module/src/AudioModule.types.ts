// Define your exported module types here.
export type ProgressUpdateEvent = {
  currentTime: number;
  duration: number;
};

export type PlaybackStateChangeEvent = {
  playbackState: boolean;
}

export type ExpoAudioModuleEvents = {
  onProgressUpdate: (event: ProgressUpdateEvent) => void;
  onPlaybackStateChange: (event: PlaybackStateChangeEvent) => void;
};
