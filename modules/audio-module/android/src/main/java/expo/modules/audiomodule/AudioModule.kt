package expo.modules.audiomodule

import android.media.MediaPlayer
import android.net.Uri
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.IllegalArgumentException
import kotlin.IllegalStateException
import kotlin.system.measureTimeMillis

class AudioModule : Module() {
    private var player: MediaPlayer? = null

    override fun definition() = ModuleDefinition {
        Name("AudioModule")
        val context = appContext.reactContext
            ?: throw IllegalStateException("React context is unavailable")

        Function("playAudio") { source: String ->

            val uri = Uri.parse(source)

            player?.release()
            val timeTaken = measureTimeMillis {
                player = MediaPlayer.create(context, uri)
                    ?: throw IllegalArgumentException(
                        "Unable to create MediaPlayer for URI: $source"
                    )
            }

            Log.d("AudioModule", "Time taken to create MediaPlayer: $timeTaken ms")

            player?.start()
        }
    }
}
