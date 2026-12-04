package expo.modules.fingerprintmodule

import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.roundToInt

internal object FingerprintGenerator {
    private const val CODEC_TIMEOUT_US = 10_000L
    private const val TARGET_SAMPLE_RATE = 44_100
    private const val STALL_TIMEOUT_NS = 10_000_000_000L

    fun generate(file: File, maxDurationSeconds: Double): Map<String, Any> {
        val extractor = MediaExtractor()
        var decoder: MediaCodec? = null
        var decoderStarted = false
        var contextHandle = 0L

        try {
            extractor.setDataSource(file.absolutePath)

            var audioTrackIndex = -1
            var audioFormat: MediaFormat? = null
            for (trackIndex in 0 until extractor.trackCount) {
                val format = extractor.getTrackFormat(trackIndex)
                val mime = format.getString(MediaFormat.KEY_MIME)
                if (mime?.startsWith("audio/") == true) {
                    audioTrackIndex = trackIndex
                    audioFormat = format
                    break
                }
            }

            val trackFormat = audioFormat
                ?: throw IllegalArgumentException("No audio track was found in the file.")
            val mime = trackFormat.getString(MediaFormat.KEY_MIME)
                ?: throw IllegalArgumentException("The audio track has no codec MIME type.")
            extractor.selectTrack(audioTrackIndex)

            val trackDurationSeconds = if (trackFormat.containsKey(MediaFormat.KEY_DURATION)) {
                trackFormat.getLong(MediaFormat.KEY_DURATION).takeIf { it > 0L }?.div(1_000_000.0)
            } else {
                null
            }

            contextHandle = ChromaprintNative.nativeNew()
            if (contextHandle == 0L) {
                throw IllegalStateException("Unable to create a Chromaprint context.")
            }

            val codec = MediaCodec.createDecoderByType(mime)
            decoder = codec
            codec.configure(trackFormat, null, null, 0)
            codec.start()
            decoderStarted = true

            val session = FingerprintSession(contextHandle, maxDurationSeconds)
            val bufferInfo = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false
            var lastProgressNs = System.nanoTime()

            while (!outputDone && !session.limitReached) {
                var progressed = false

                if (!inputDone) {
                    val inputIndex = codec.dequeueInputBuffer(CODEC_TIMEOUT_US)
                    if (inputIndex >= 0) {
                        progressed = true
                        val inputBuffer = codec.getInputBuffer(inputIndex)
                            ?: throw IllegalStateException("The decoder returned no input buffer.")
                        inputBuffer.clear()

                        val sampleTimeUs = extractor.sampleTime
                        if (sampleTimeUs < 0L) {
                            codec.queueInputBuffer(
                                inputIndex,
                                0,
                                0,
                                0L,
                                MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                            )
                            inputDone = true
                        } else {
                            val sampleSize = extractor.readSampleData(inputBuffer, 0)
                            if (sampleSize < 0) {
                                codec.queueInputBuffer(
                                    inputIndex,
                                    0,
                                    0,
                                    sampleTimeUs,
                                    MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                                )
                                inputDone = true
                            } else {
                                codec.queueInputBuffer(
                                    inputIndex,
                                    0,
                                    sampleSize,
                                    sampleTimeUs,
                                    extractor.sampleFlags,
                                )
                                extractor.advance()
                            }
                        }
                    }
                }

                val outputIndex = codec.dequeueOutputBuffer(bufferInfo, CODEC_TIMEOUT_US)
                if (outputIndex >= 0) {
                    progressed = true
                    try {
                        val isCodecConfig = bufferInfo.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
                        if (bufferInfo.size > 0 && !isCodecConfig) {
                            val outputBuffer = codec.getOutputBuffer(outputIndex)
                                ?: throw IllegalStateException("The decoder returned no output buffer.")
                            session.consume(outputBuffer, bufferInfo, codec.outputFormat)
                        }
                        outputDone = bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0
                    } finally {
                        codec.releaseOutputBuffer(outputIndex, false)
                    }
                }

                val now = System.nanoTime()
                if (progressed) {
                    lastProgressNs = now
                } else if (now - lastProgressNs > STALL_TIMEOUT_NS) {
                    throw IllegalStateException("The audio decoder stopped responding.")
                }
            }

            if (!session.hasSamples) {
                throw IllegalStateException("No audio samples were decoded from the file.")
            }
            if (!ChromaprintNative.nativeFinish(contextHandle)) {
                throw IllegalStateException("Unable to finish the audio fingerprint.")
            }

            val fingerprint = ChromaprintNative.nativeGetFingerprint(contextHandle)
                ?.takeIf { it.isNotEmpty() }
                ?: throw IllegalStateException("Unable to compute the audio fingerprint.")
            val hashValue = ChromaprintNative.nativeGetHash(contextHandle)
            if (hashValue < 0L) {
                throw IllegalStateException("Unable to compute the audio fingerprint hash.")
            }

            return mapOf(
                "fingerprint" to fingerprint,
                "hash" to java.lang.Long.toHexString(hashValue).padStart(8, '0'),
                "duration" to (trackDurationSeconds ?: session.processedDurationSeconds),
            )
        } finally {
            if (contextHandle != 0L) {
                runCatching { ChromaprintNative.nativeFree(contextHandle) }
            }
            decoder?.let { codec ->
                if (decoderStarted) {
                    runCatching { codec.stop() }
                }
                runCatching { codec.release() }
            }
            runCatching { extractor.release() }
        }
    }

    private class FingerprintSession(
        private val contextHandle: Long,
        private val maxDurationSeconds: Double,
    ) {
        private var decoderRate = 0
        private var decoderChannels = 0
        private var maxSamples = Long.MAX_VALUE
        private var samplesFed = 0L
        private var started = false
        private var resampler: MonoPcmResampler? = null

        val limitReached: Boolean
            get() = started && samplesFed >= maxSamples

        val hasSamples: Boolean
            get() = samplesFed > 0L

        val processedDurationSeconds: Double
            get() = samplesFed.toDouble() / TARGET_SAMPLE_RATE.toDouble()

        fun consume(buffer: ByteBuffer, info: MediaCodec.BufferInfo, format: MediaFormat) {
            val outputRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            val outputChannels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            require(outputRate > 0 && outputChannels > 0) {
                "The decoder returned an invalid audio format."
            }

            if (!started) {
                if (!ChromaprintNative.nativeStart(contextHandle, TARGET_SAMPLE_RATE, 1)) {
                    throw IllegalStateException("Unable to start Chromaprint for decoded audio.")
                }
                decoderRate = outputRate
                decoderChannels = outputChannels
                resampler = MonoPcmResampler(outputRate, outputChannels)
                maxSamples = calculateMaxSamples(maxDurationSeconds)
                started = true
            } else if (outputRate != decoderRate || outputChannels != decoderChannels) {
                throw IllegalStateException("The decoder changed its audio format while decoding.")
            }

            val encoding = if (format.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                format.getInteger(MediaFormat.KEY_PCM_ENCODING)
            } else {
                AudioFormat.ENCODING_PCM_16BIT
            }
            val pcm = decodePcm16(buffer, info, encoding)
            val mono = (resampler ?: throw IllegalStateException("The resampler is unavailable."))
                .process(pcm)

            val remaining = maxSamples - samplesFed
            if (remaining <= 0L) return

            val allowedSamples = minOf(mono.size.toLong(), remaining).toInt()
            if (allowedSamples == 0) return

            if (!ChromaprintNative.nativeFeed(contextHandle, mono, allowedSamples)) {
                throw IllegalStateException("Failed to feed decoded audio to Chromaprint.")
            }
            samplesFed += allowedSamples
        }

        private fun calculateMaxSamples(seconds: Double): Long {
            val count = seconds * TARGET_SAMPLE_RATE.toDouble()
            return if (!count.isFinite() || count >= Long.MAX_VALUE.toDouble()) {
                Long.MAX_VALUE
            } else {
                count.toLong()
            }
        }

        private fun decodePcm16(
            buffer: ByteBuffer,
            info: MediaCodec.BufferInfo,
            encoding: Int,
        ): ShortArray {
            val endOffset = info.offset.toLong() + info.size.toLong()
            require(info.offset >= 0 && info.size >= 0 && endOffset <= buffer.limit().toLong()) {
                "The decoder returned an invalid PCM buffer range."
            }

            val pcmBuffer = buffer.duplicate().order(ByteOrder.LITTLE_ENDIAN)
            pcmBuffer.position(info.offset)
            pcmBuffer.limit(endOffset.toInt())

            return when (encoding) {
                AudioFormat.ENCODING_PCM_16BIT -> {
                    require(info.size % Short.SIZE_BYTES == 0) {
                        "The decoder returned an incomplete 16-bit PCM sample."
                    }
                    ShortArray(info.size / Short.SIZE_BYTES) { pcmBuffer.short }
                }

                AudioFormat.ENCODING_PCM_FLOAT -> {
                    require(info.size % Float.SIZE_BYTES == 0) {
                        "The decoder returned an incomplete floating-point PCM sample."
                    }
                    ShortArray(info.size / Float.SIZE_BYTES) {
                        val value = pcmBuffer.float.coerceIn(-1.0f, 1.0f)
                        if (value <= -1.0f) Short.MIN_VALUE else (value * Short.MAX_VALUE).toInt().toShort()
                    }
                }

                else -> throw IllegalArgumentException("Unsupported decoded PCM encoding: $encoding")
            }
        }
    }

    private class MonoPcmResampler(
        private val inputRate: Int,
        private val inputChannels: Int,
    ) {
        private val step = inputRate.toDouble() / TARGET_SAMPLE_RATE.toDouble()
        private var mono = ShortArray(0)
        private var monoCount = 0
        private var position = 0.0
        private var leftover = ShortArray(0)

        fun process(input: ShortArray): ShortArray {
            if (appendMono(input) == 0) return ShortArray(0)

            val estimate = (monoCount / step).toInt() + 2
            val output = ShortArray(estimate)
            var outputCount = 0

            while (position < monoCount - 1) {
                val index = position.toInt()
                val fraction = position - index
                val start = mono[index].toInt()
                val end = mono[index + 1].toInt()
                val value = (start + (end - start) * fraction).roundToInt()
                output[outputCount++] = value
                    .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                    .toShort()
                position += step
            }

            compact()
            return if (outputCount == output.size) output else output.copyOf(outputCount)
        }

        private fun appendMono(input: ShortArray): Int {
            val combined = if (leftover.isEmpty()) {
                input
            } else {
                ShortArray(leftover.size + input.size).also { buffer ->
                    leftover.copyInto(buffer, 0)
                    input.copyInto(buffer, leftover.size)
                }
            }

            val aligned = combined.size - combined.size % inputChannels
            leftover = if (aligned == combined.size) {
                ShortArray(0)
            } else {
                combined.copyOfRange(aligned, combined.size)
            }

            val frames = aligned / inputChannels
            if (frames > 0) {
                ensureCapacity(monoCount + frames)
                var source = 0
                for (frame in 0 until frames) {
                    var sum = 0
                    for (channel in 0 until inputChannels) {
                        sum += combined[source++].toInt()
                    }
                    mono[monoCount++] = (sum / inputChannels).toShort()
                }
            }

            return aligned
        }

        private fun ensureCapacity(capacity: Int) {
            if (mono.size >= capacity) return

            var newSize = if (mono.size == 0) 16 else mono.size * 2
            while (newSize < capacity) {
                newSize *= 2
            }
            mono = mono.copyOf(newSize)
        }

        private fun compact() {
            val drop = position.toInt().coerceIn(0, monoCount)
            if (drop == 0) return

            mono.copyInto(mono, 0, drop, monoCount)
            monoCount -= drop
            position -= drop
        }
    }
}
