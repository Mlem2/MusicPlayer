import { NativeModule, requireNativeModule } from "expo";
import { ProgressUpdateEvent ,ExpoAudioModuleEvents } from "./AudioModule.types";

declare class AudioModule extends NativeModule<ExpoAudioModuleEvents> {
  setupAudio: (source: String) => void;
  playAudio: () => void;
  pauseAudio: () => void;
  seekAudio: (seconds: number) => void;
  getAudioProgress: () => number;
}

export default requireNativeModule<AudioModule>("AudioModule");
export { ProgressUpdateEvent };
