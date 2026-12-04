import { NativeModule, requireNativeModule } from "expo";

declare class FingerprintModule extends NativeModule<{}> {
  GetFingerprint(
    source: string,
    maxDuration?: number,
  ): Promise<{ fingerprint: string; hash: string; duration: number }>;
}

export default requireNativeModule<FingerprintModule>("FingerprintModule");
