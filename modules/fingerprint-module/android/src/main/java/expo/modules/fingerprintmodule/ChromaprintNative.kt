package expo.modules.fingerprintmodule

internal object ChromaprintNative {
    init {
        System.loadLibrary("chromaprint_jni")
    }

    external fun nativeNew(): Long

    external fun nativeStart(handle: Long, sampleRate: Int, channels: Int): Boolean

    external fun nativeFeed(handle: Long, samples: ShortArray, size: Int): Boolean

    external fun nativeFinish(handle: Long): Boolean

    external fun nativeGetFingerprint(handle: Long): String?

    // Returns a widened unsigned 32-bit hash, or -1 on failure.
    external fun nativeGetHash(handle: Long): Long

    external fun nativeFree(handle: Long)
}
