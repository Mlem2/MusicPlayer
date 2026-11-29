package expo.modules.audiomodule

import android.media.MediaPlayer
import android.net.Uri
import android.os.Environment
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import kotlin.IllegalArgumentException
import kotlin.IllegalStateException

class TrackMetadata : Record {
    @Field
    val name: String = ""

    @Field
    val artist: String = ""

    @Field
    val albumName: String = ""

    @Field
    val artwork: String = ""
}

class AudioModule : Module() {
    private var player: MediaPlayer? = null
    private var currentTrackName: String = ""
    private var currentTrackArtist: String = ""
    private var currentTrackAlbumName: String = ""
    private var currentTrackArtwork: String = ""
    private val handler = Handler(Looper.getMainLooper())
    private var progressRunnable: Runnable? = null

    override fun definition() = ModuleDefinition {
        Name("AudioModule")

        Events("onProgressUpdate", "onPlaybackStateChange", "onTrackChange", "onTrackFinish")

        Function("setupAudio") { source: String, metadata: TrackMetadata ->
            val context = appContext.reactContext
                ?: throw IllegalStateException("React context is unavailable")

            stopTimer()
            player?.setOnCompletionListener(null)
            player?.release()
            player = null

            currentTrackName = metadata.name
            currentTrackArtist = metadata.artist
            currentTrackAlbumName = metadata.albumName
            currentTrackArtwork = metadata.artwork

            player = MediaPlayer.create(context, resolveUri(source))
                ?: throw IllegalArgumentException(
                    "Unable to create MediaPlayer for URI: $source"
                )

            player?.setOnCompletionListener {
                stopTimer()
                sendPlaybackStateChangeEvent()
                sendTrackFinishEvent()
            }

            player?.start()
            sendTrackChangeEvent()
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
        if (source.startsWith("file://")) {
            return Uri.parse(source)
        }

        if (source.startsWith("/")) {
            return Uri.fromFile(File(source))
        }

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

    private fun sendTrackChangeEvent() {
        val currentPlayer = player ?: return
        val duration = currentPlayer.duration.coerceAtLeast(0) / 1000.0
        sendEvent(
            "onTrackChange",
            mapOf(
                "name" to currentTrackName,
                "artist" to currentTrackArtist,
                "duration" to duration,
                "albumName" to currentTrackAlbumName,
                "artwork" to currentTrackArtwork
            )
        )
    }

    private fun sendTrackFinishEvent() {
        sendEvent("onTrackFinish", emptyMap<String, Any?>())
    }
}
