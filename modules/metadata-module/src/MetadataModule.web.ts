import { registerWebModule, NativeModule } from 'expo';
import type { MetadataWriteResult } from './MetadataModule.types';

// MetadataModule is not available on the web platform.
class MetadataModule extends NativeModule<{}> {
  writeMetadata = async (): Promise<MetadataWriteResult> => ({
    written: false,
    reason: 'unsupported-format',
    message: 'Unsupported on web',
  });
}

export default registerWebModule(MetadataModule, 'MetadataModule');
