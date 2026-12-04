import { registerWebModule, NativeModule } from 'expo';

// FingerprintModule is not available on the web platform.
class FingerprintModule extends NativeModule<{}> {}

export default registerWebModule(FingerprintModule, 'FingerprintModule');
