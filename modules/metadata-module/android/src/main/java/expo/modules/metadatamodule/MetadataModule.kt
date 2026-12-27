package expo.modules.metadatamodule

import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.nio.file.AtomicMoveNotSupportedException
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.util.UUID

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

        AsyncFunction("writeMetadata") { source: String, patch: Map<String, String?> ->
            fun trimmed(key: String): String? {
                val v = patch[key]?.trim()
                return if (v.isNullOrEmpty()) null else v
            }

            val title = trimmed("Title")
            val artist = trimmed("Artist")
            val albumName = trimmed("AlbumName")
            val artworkPath = trimmed("ArtworkPath")

            if (title == null && artist == null && albumName == null && artworkPath == null) {
                return@AsyncFunction mapOf<String, Any>(
                    "written" to false,
                    "reason" to "no-changes",
                )
            }

            val target = try {
                File(resolveUri(source).path ?: return@AsyncFunction mapOf<String, Any>(
                    "written" to false,
                    "reason" to "failed",
                    "message" to "Invalid URL",
                ))
            } catch (e: Exception) {
                return@AsyncFunction mapOf<String, Any>(
                    "written" to false,
                    "reason" to "failed",
                    "message" to (e.message ?: "Invalid URL"),
                )
            }

            val artworkResolvedPath: String? = if (artworkPath == null) {
                null
            } else {
                try {
                    resolveUri(artworkPath).path ?: return@AsyncFunction mapOf<String, Any>(
                        "written" to false,
                        "reason" to "failed",
                        "message" to "Invalid artwork URL",
                    )
                } catch (e: Exception) {
                    return@AsyncFunction mapOf<String, Any>(
                        "written" to false,
                        "reason" to "failed",
                        "message" to "Invalid artwork URL",
                    )
                }
            }

            if (!target.exists() || !target.isFile) {
                return@AsyncFunction mapOf<String, Any>(
                    "written" to false,
                    "reason" to "failed",
                    "message" to "File not found",
                )
            }

            if (target.extension.lowercase() == "aac") {
                return@AsyncFunction mapOf<String, Any>(
                    "written" to false,
                    "reason" to "unsupported-format",
                )
            }

            val ext = target.extension
            val tempFile = File(target.parentFile, ".${UUID.randomUUID()}.$ext")

            try {
                target.copyTo(tempFile, overwrite = false)

                val result = TagLibNative.nativeWriteMetadata(
                    tempFile.absolutePath.toByteArray(Charsets.UTF_8),
                    title?.toByteArray(Charsets.UTF_8),
                    artist?.toByteArray(Charsets.UTF_8),
                    albumName?.toByteArray(Charsets.UTF_8),
                    artworkResolvedPath?.toByteArray(Charsets.UTF_8),
                )

                when {
                    result == "OK" -> {
                        replaceFile(tempFile, target)
                        mapOf<String, Any>("written" to true)
                    }
                    result.startsWith("OK_WITH_WARNING:") -> {
                        replaceFile(tempFile, target)
                        mapOf<String, Any>(
                            "written" to true,
                            "message" to result.removePrefix("OK_WITH_WARNING:"),
                        )
                    }
                    result == "UNSUPPORTED" -> mapOf<String, Any>(
                        "written" to false,
                        "reason" to "unsupported-format",
                    )
                    result == "NO_CHANGES" -> mapOf<String, Any>(
                        "written" to false,
                        "reason" to "no-changes",
                    )
                    result.startsWith("ERROR:") -> mapOf<String, Any>(
                        "written" to false,
                        "reason" to "failed",
                        "message" to result.removePrefix("ERROR:"),
                    )
                    else -> mapOf<String, Any>(
                        "written" to false,
                        "reason" to "failed",
                        "message" to "TagLib save failed",
                    )
                }
            } catch (e: Exception) {
                mapOf<String, Any>(
                    "written" to false,
                    "reason" to "failed",
                    "message" to (e.message ?: "TagLib save failed"),
                )
            } finally {
                if (tempFile.exists()) tempFile.delete()
            }
        }
    }

    private fun replaceFile(temp: File, target: File) {
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                Files.move(
                    temp.toPath(),
                    target.toPath(),
                    StandardCopyOption.REPLACE_EXISTING,
                    StandardCopyOption.ATOMIC_MOVE,
                )
            } catch (e: AtomicMoveNotSupportedException) {
                Files.move(
                    temp.toPath(),
                    target.toPath(),
                    StandardCopyOption.REPLACE_EXISTING,
                )
            }
            return
        }
        // File.renameTo on Android/POSIX is rename(2): for a same-directory
        // regular file it atomically replaces an existing destination, so no
        // backup rotation is needed; on failure the target is intact and the
        // caller's finally deletes the temp file.
        if (!temp.renameTo(target)) {
            throw IllegalStateException("Failed to replace target file")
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
