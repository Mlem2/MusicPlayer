import { NativeModule, requireNativeModule } from "expo";
import { ExpoAudioModuleEvents } from "./AudioModule.types";

declare class AudioModule extends NativeModule<ExpoAudioModuleEvents> {
  playAudio: (source: String) => void;
}

export default requireNativeModule<AudioModule>("AudioModule");
