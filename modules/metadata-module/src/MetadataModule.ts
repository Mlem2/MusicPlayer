import { NativeModule, requireNativeModule } from "expo";
import { MetadataModuleEvents, TrackMetadata } from "./MetadataModule.types";

declare class MetadataModule extends NativeModule<MetadataModuleEvents> {
  getMetadata: (source: string) => Promise<TrackMetadata>;
}

export default requireNativeModule<MetadataModule>("MetadataModule");
