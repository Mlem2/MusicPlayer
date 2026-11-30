package expo.modules.metadatamodule

import android.media.MediaMetadataRetriever
import android.net.Uri
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class MetadataModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("MetadataModule")

        AsyncFunction("getMetadata") { source: String ->
            val context = appContext.reactContext
                ?: throw IllegalStateException("React context is unavailable")
            val retriever = MediaMetadataRetriever()

            try {
                retriever.setDataSource(context, resolveUri(source))

                val result = mutableMapOf<String, Any>()

                retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE)?.let {
                    result["Title"] = it
                }
                retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST)?.let {
                    result["Artist"] = it
                }
                retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM)?.let {
                    result["AlbumName"] = it
                }
                retriever.embeddedPicture?.let { bytes ->
                    result["Artwork"] = Base64.encodeToString(bytes, Base64.NO_WRAP)
                }

                result

            } finally {
                retriever.release()
            }
        }
    }

    private fun resolveUri(source: String): Uri {
        if (source.startsWith("file://")) {
            return Uri.parse(source)
        }

        if (source.startsWith("/")) {
            return Uri.fromFile(File(source))
        }

        val file = File(appContext.persistentFilesDirectory, source)
        if (!file.exists() || !file.canRead()) {
            throw IllegalArgumentException(
                "Unable to find \"$source\" in app files dir: ${file.absolutePath}"
            )
        }
        return Uri.fromFile(file)
    }
}
