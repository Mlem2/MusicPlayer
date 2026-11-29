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
  albumName: string;
  artwork: string;
};

export type TrackChangeEvent = {
  name: string;
  artist: string;
  duration: number;
  albumName: string;
  artwork: string;
};

export type ExpoAudioModuleEvents = {
  onProgressUpdate: (event: ProgressUpdateEvent) => void;
  onPlaybackStateChange: (event: PlaybackStateChangeEvent) => void;
  onTrackChange: (event: TrackChangeEvent) => void;
  onTrackFinish: () => void;
};
