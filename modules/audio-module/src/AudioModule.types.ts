// Define your exported module types here.
export type ProgressUpdateEvent = {
  currentTime: number;
  duration: number;
};

export type ExpoAudioModuleEvents = {
  onProgressUpdate: (event: ProgressUpdateEvent) => void;
};
