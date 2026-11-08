package expo.modules.audiomodule

import android.media.MediaPlayer
import android.net.Uri
import android.os.Environment
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import kotlin.IllegalArgumentException
import kotlin.IllegalStateException

class AudioModule : Module() {
    private var player: MediaPlayer? = null
    private val handler = Handler(Looper.getMainLooper())
    private var progressRunnable: Runnable? = null

    override fun definition() = ModuleDefinition {
        Name("AudioModule")

        Events("onProgressUpdate", "onPlaybackStateChange")

        Function("setupAudio") { source: String ->
            val context = appContext.reactContext
                ?: throw IllegalStateException("React context is unavailable")

            player?.release()
            player = null

            player = MediaPlayer.create(context, resolveUri(source))
                ?: throw IllegalArgumentException(
                    "Unable to create MediaPlayer for URI: $source"
                )

            player?.start()
            sendPlaybackStateChangeEvent()
            startTimer()
        }

        AsyncFunction("pauseAudio") {
            val currentPlayer = player ?: return@AsyncFunction null
            if (currentPlayer.isPlaying) {
                currentPlayer.pause()
                sendPlaybackStateChangeEvent()
                stopTimer()
            }
            return@AsyncFunction null
        }

        AsyncFunction("playAudio") {
          val currentPlayer = player ?: return@AsyncFunction null
          if (!currentPlayer.isPlaying) {
            currentPlayer.start()
            sendPlaybackStateChangeEvent()
            startTimer()
          }
          return@AsyncFunction null
        }

        AsyncFunction("seekAudio") { seconds: Double ->
          val currentPlayer = player ?: return@AsyncFunction null
          val durationMs = currentPlayer.duration.coerceAtLeast(0)
          val positionMs = (seconds * 1000.0)
              .coerceIn(0.0, durationMs.toDouble())
              .toInt()
          currentPlayer.seekTo(positionMs)
          sendProgressEvent()
          return@AsyncFunction null
        }

        AsyncFunction("getAudioProgress") {
          (player?.currentPosition ?: 0) / 1000.0
        }

        AsyncFunction("getAudioDuration") {
          (player?.duration ?: 0) / 1000.0
        }

        OnDestroy {
            stopTimer()
            player?.release()
            player = null
        }
    }

    private fun resolveUri(source: String): Uri {
        val context = appContext.reactContext
            ?: throw IllegalStateException("React context is unavailable")

        val documentsDirectories = listOfNotNull(
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
        )

        val file = documentsDirectories
            .map { File(it, source) }
            .firstOrNull { it.exists() && it.canRead() }
            ?: throw IllegalArgumentException(
                "Unable to find \"$source\" in the Documents folder. Searched: " +
                    documentsDirectories.joinToString { File(it, source).absolutePath }
            )

        return Uri.fromFile(file)
    }

    private fun startTimer() {
        stopTimer()

        val runnable = object : Runnable {
            override fun run() {
                sendProgressEvent()
                handler.postDelayed(this, 100)
            }
        }

        progressRunnable = runnable
        handler.postDelayed(runnable, 100)
    }

    private fun stopTimer() {
        progressRunnable?.let { handler.removeCallbacks(it) }
        progressRunnable = null
    }

    private fun sendProgressEvent() {
      val currentPlayer = player ?: return
      val duration = currentPlayer.duration
      if (duration <= 0) {
          return
      }

      sendEvent(
          "onProgressUpdate",
          mapOf(
              "currentTime" to currentPlayer.currentPosition / 1000.0,
              "duration" to duration / 1000.0
          )
      )
    }

    private fun sendPlaybackStateChangeEvent() {
      sendEvent(
          "onPlaybackStateChange",
          mapOf(
              "playbackState" to player?.isPlaying
          )
      )
    }
}
