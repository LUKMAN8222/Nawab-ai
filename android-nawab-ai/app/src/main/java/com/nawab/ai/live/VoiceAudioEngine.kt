package com.nawab.ai.live

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.sqrt

class VoiceAudioEngine(
    private val scope: CoroutineScope,
    private val onPcmCaptured: (ByteArray) -> Unit,
    private val onAmplitudeChanged: (Float) -> Unit
) {
    private var audioRecord: AudioRecord? = null
    private var recordJob: Job? = null
    private var audioTrack: AudioTrack? = null

    @Volatile
    private var isRecording = false

    @SuppressLint("MissingPermission")
    fun startRecording() {
        if (isRecording) return
        val sampleRate = 16000
        val minBuf = AudioRecord.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val bufferSize = maxOf(minBuf, 3200)

        audioRecord = AudioRecord(
            MediaRecorder.AudioSource.VOICE_COMMUNICATION,
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            bufferSize
        )
        audioRecord?.startRecording()
        isRecording = true

        recordJob = scope.launch(Dispatchers.IO) {
            val buffer = ByteArray(bufferSize)
            while (isActive && isRecording) {
                val read = audioRecord?.read(buffer, 0, buffer.size) ?: 0
                if (read > 0) {
                    val chunk = buffer.copyOf(read)
                    onPcmCaptured(chunk)
                    onAmplitudeChanged(calculateNormalizedRms(chunk))
                }
            }
        }
    }

    fun stopRecording() {
        isRecording = false
        recordJob?.cancel()
        recordJob = null
        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (_: Exception) {
        }
        audioRecord = null
        onAmplitudeChanged(0f)
    }

    fun initPlayback() {
        if (audioTrack != null) return
        val sampleRate = 24000
        val minBuf = AudioTrack.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        audioTrack = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANT)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setSampleRate(sampleRate)
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(maxOf(minBuf, 4800))
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
        audioTrack?.play()
    }

    fun playPcm24k(pcmBytes: ByteArray) {
        if (audioTrack == null) initPlayback()
        audioTrack?.write(pcmBytes, 0, pcmBytes.size)
        onAmplitudeChanged(calculateNormalizedRms(pcmBytes))
    }

    fun clearPlayback() {
        try {
            audioTrack?.pause()
            audioTrack?.flush()
            audioTrack?.play()
        } catch (_: Exception) {
        }
        onAmplitudeChanged(0f)
    }

    fun release() {
        stopRecording()
        try {
            audioTrack?.stop()
            audioTrack?.release()
        } catch (_: Exception) {
        }
        audioTrack = null
    }

    private fun calculateNormalizedRms(pcm16Le: ByteArray): Float {
        if (pcm16Le.size < 2) return 0f
        var sum = 0.0
        val samples = pcm16Le.size / 2
        for (i in 0 until samples) {
            val lo = pcm16Le[i * 2].toInt() and 0xFF
            val hi = pcm16Le[i * 2 + 1].toInt()
            val sample = (hi shl 8) or lo
            sum += (sample * sample).toDouble()
        }
        return (sqrt(sum / samples) / 8000.0).toFloat().coerceIn(0f, 1f)
    }
}
