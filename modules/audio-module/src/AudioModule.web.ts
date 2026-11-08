import { registerWebModule, NativeModule } from 'expo';

class AudioModule extends NativeModule<{}> {}

export default registerWebModule(AudioModule, 'AudioModule');
