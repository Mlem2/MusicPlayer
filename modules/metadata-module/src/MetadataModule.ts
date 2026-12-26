import { NativeModule, requireNativeModule } from "expo";
import {
  MetadataModuleEvents,
  MetadataWritePatch,
  MetadataWriteResult,
  TrackMetadata,
} from "./MetadataModule.types";

declare class MetadataModule extends NativeModule<MetadataModuleEvents> {
  getMetadata: (source: string) => Promise<TrackMetadata>;
  writeMetadata: (
    source: string,
    patch: MetadataWritePatch,
  ) => Promise<MetadataWriteResult>;
}

export default requireNativeModule<MetadataModule>("MetadataModule");
