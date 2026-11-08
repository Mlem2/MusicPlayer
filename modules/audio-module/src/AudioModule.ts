import { NativeModule, requireNativeModule } from "expo";
import { ProgressUpdateEvent ,ExpoAudioModuleEvents, PlaybackStateChangeEvent } from "./AudioModule.types";

declare class AudioModule extends NativeModule<ExpoAudioModuleEvents> {
  setupAudio: (source: String) => void;
  playAudio: () => void;
  pauseAudio: () => void;
  seekAudio: (seconds: number) => void;
  getAudioProgress: () => number;
  getAudioDuration: () => number;
}

export default requireNativeModule<AudioModule>("AudioModule");
export { ProgressUpdateEvent, PlaybackStateChangeEvent };
