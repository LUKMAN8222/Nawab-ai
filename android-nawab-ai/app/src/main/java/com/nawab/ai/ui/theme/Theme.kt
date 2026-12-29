package com.nawab.ai.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Premium Gold & Black NAWAB AI palette
private val DarkColors = darkColorScheme(
    primary = Color(0xFFD4AF37),
    onPrimary = Color(0xFF0A0803),
    secondary = Color(0xFFB8922E),
    onSecondary = Color(0xFF0A0803),
    background = Color(0xFF070706),
    onBackground = Color(0xFFF3EBD6),
    surface = Color(0xFF12110E),
    onSurface = Color(0xFFF3EBD6),
    surfaceVariant = Color(0xFF1C1A14),
    onSurfaceVariant = Color(0xFFB5A98A),
    outline = Color(0xFF2D281D),
    error = Color(0xFFF87171)
)

private val LightColors = lightColorScheme(
    primary = Color(0xFF9A7418),
    onPrimary = Color(0xFFFFFFFF),
    secondary = Color(0xFF7C5D12),
    onSecondary = Color(0xFFFFFFFF),
    background = Color(0xFFFAF8F3),
    onBackground = Color(0xFF14120D),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF14120D),
    surfaceVariant = Color(0xFFF0ECE1),
    onSurfaceVariant = Color(0xFF5A523F),
    outline = Color(0xFFDFD6C0),
    error = Color(0xFFDC2626)
)

@Composable
fun NawabAITheme(darkTheme: Boolean = true, content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content
    )
}
