import { registerWebModule, NativeModule } from 'expo';

// MetadataModule is not available on the web platform.
class MetadataModule extends NativeModule<{}> {}

export default registerWebModule(MetadataModule, 'MetadataModule');
