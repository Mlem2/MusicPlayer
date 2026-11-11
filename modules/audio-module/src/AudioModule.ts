import { NativeModule, requireNativeModule } from "expo";
import {
  ProgressUpdateEvent,
  ExpoAudioModuleEvents,
  PlaybackStateChangeEvent,
  TrackChangeEvent,
  TrackMetadata,
} from "./AudioModule.types";

declare class AudioModule extends NativeModule<ExpoAudioModuleEvents> {
  setupAudio: (source: string, metadata: TrackMetadata) => void;
  playAudio: () => void;
  pauseAudio: () => void;
  seekAudio: (seconds: number) => void;
  getAudioProgress: () => number;
  getAudioDuration: () => number;
}

export default requireNativeModule<AudioModule>("AudioModule");
export {
  ProgressUpdateEvent,
  PlaybackStateChangeEvent,
  TrackChangeEvent,
  TrackMetadata,
};
