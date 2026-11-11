// Define your exported module types here.
export type ProgressUpdateEvent = {
  currentTime: number;
  duration: number;
};

export type PlaybackStateChangeEvent = {
  playbackState: boolean;
};

export type TrackMetadata = {
  name: string;
  artist: string;
};

export type TrackChangeEvent = {
  name: string;
  artist: string;
  duration: number;
};

export type ExpoAudioModuleEvents = {
  onProgressUpdate: (event: ProgressUpdateEvent) => void;
  onPlaybackStateChange: (event: PlaybackStateChangeEvent) => void;
  onTrackChange: (event: TrackChangeEvent) => void;
  onTrackFinish: () => void;
};
