package expo.modules.fingerprintmodule

import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

internal class FingerprintModuleException(message: String) :
    CodedException("ERR_FINGERPRINT_MODULE", message, null)

class FingerprintModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("FingerprintModule")

        AsyncFunction("GetFingerprint") { source: String, maxDuration: Double? ->
            val requested = maxDuration ?: 0.0
            val maxDurationSeconds = if (requested > 0.0) {
                requested
            } else {
                DEFAULT_MAX_DURATION_SECONDS
            }

            FingerprintGenerator.generate(resolveFile(source), maxDurationSeconds)
        }
    }

    private fun resolveFile(source: String): File {
        val uri = Uri.parse(source)
        return when {
            uri.scheme?.equals("file", ignoreCase = true) == true ->
                uri.path?.let(::File) ?: throw FingerprintModuleException("Invalid URL")

            source.startsWith("/") -> File(source)

            else -> throw FingerprintModuleException("Invalid URL")
        }
    }

    private companion object {
        const val DEFAULT_MAX_DURATION_SECONDS = 120.0
    }
}
