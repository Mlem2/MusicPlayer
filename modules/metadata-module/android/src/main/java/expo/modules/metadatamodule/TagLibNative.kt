package expo.modules.metadatamodule

internal object TagLibNative {
    init {
        System.loadLibrary("taglib_jni")
    }

    external fun nativeWriteMetadata(
        pathUtf8: ByteArray,
        titleUtf8: ByteArray?,
        artistUtf8: ByteArray?,
        albumUtf8: ByteArray?,
        artworkPathUtf8: ByteArray?,
    ): String
}
