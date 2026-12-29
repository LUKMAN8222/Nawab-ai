package com.nawab.ai.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.sin

@Composable
fun VoiceWaveform(
    amplitude: Float,
    isActive: Boolean,
    phase: Float,
    modifier: Modifier = Modifier
) {
    val gold = MaterialTheme.colorScheme.primary
    val idle = MaterialTheme.colorScheme.outline
    val smoothAmp by animateFloatAsState(
        targetValue = if (isActive) amplitude.coerceIn(0.1f, 1f) else 0.05f,
        animationSpec = tween(durationMillis = 120),
        label = "nawab_wave_amp"
    )

    Canvas(modifier = modifier.fillMaxWidth().height(72.dp)) {
        val bars = 30
        val spacing = size.width / bars
        val barWidth = spacing * 0.44f
        val centerY = size.height / 2f
        for (i in 0 until bars) {
            val norm = i.toFloat() / (bars - 1)
            val env = sin(norm * Math.PI).toFloat()
            val wave = if (isActive) {
                (0.3f + 0.7f * abs(sin(phase + i * 0.45f))) * smoothAmp * env
            } else {
                0.08f * env
            }
            val barH = (size.height * wave).coerceAtLeast(4.dp.toPx())
            drawRoundRect(
                color = if (isActive) gold else idle,
                topLeft = Offset(i * spacing + (spacing - barWidth) / 2f, centerY - barH / 2f),
                size = Size(barWidth, barH),
                cornerRadius = CornerRadius(barWidth / 2f, barWidth / 2f)
            )
        }
    }
}
