package com.nawab.ai.ui.screens

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.nawab.ai.data.LanguageMode
import com.nawab.ai.ui.components.VoiceWaveform
import com.nawab.ai.ui.viewmodel.AssistantViewModel

@Composable
fun HomeVoiceScreen(viewModel: AssistantViewModel) {
    val state by viewModel.uiState.collectAsState()
    val micPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) viewModel.toggleVoiceSession()
    }
    val infinite = rememberInfiniteTransition(label = "phase")
    val phase by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 6.283f,
        animationSpec = infiniteRepeatable(tween(1400, easing = LinearEasing), RepeatMode.Restart),
        label = "wave_phase"
    )

    state.pendingConfirmation?.let { pending ->
        AlertDialog(
            onDismissRequest = { viewModel.cancelPendingAction() },
            title = { Text(pending.titleHindi) },
            text = { Text(pending.descriptionHindi) },
            confirmButton = { Button(onClick = { viewModel.confirmPendingAction() }) { Text(pending.actionLabel) } },
            dismissButton = { TextButton(onClick = { viewModel.cancelPendingAction() }) { Text("रद्द करो") } }
        )
    }

    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Spacer(modifier = Modifier.height(10.dp))
            Text("NAWAB AI", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
            Spacer(modifier = Modifier.height(6.dp))
            Text(state.statusHindi, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
            Spacer(modifier = Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                LanguageMode.entries.forEach { mode ->
                    FilterChip(
                        selected = state.languageMode == mode,
                        onClick = { viewModel.setLanguageMode(mode) },
                        label = { Text(mode.displayLabel) }
                    )
                }
            }
        }

        Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            if (state.errorHindi != null) {
                Surface(color = MaterialTheme.colorScheme.error.copy(alpha = 0.14f), shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
                    Text(state.errorHindi.orEmpty(), color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(14.dp), style = MaterialTheme.typography.bodySmall)
                }
                Spacer(modifier = Modifier.height(14.dp))
            }

            if (state.liveInputTranscript.isNotBlank() || state.liveOutputTranscript.isNotBlank()) {
                Surface(color = MaterialTheme.colorScheme.surface, shape = MaterialTheme.shapes.large, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        if (state.liveInputTranscript.isNotBlank()) {
                            Text("तू: ${state.liveInputTranscript}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        if (state.liveOutputTranscript.isNotBlank()) {
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(state.liveOutputTranscript, style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                }
                Spacer(modifier = Modifier.height(20.dp))
            }

            VoiceWaveform(amplitude = state.amplitude, isActive = state.isListening, phase = phase)
            Spacer(modifier = Modifier.height(28.dp))

            FloatingActionButton(
                onClick = {
                    if (state.isConnected || state.isConnecting) viewModel.stopVoiceSession()
                    else micPermission.launch(Manifest.permission.RECORD_AUDIO)
                },
                shape = CircleShape,
                containerColor = if (state.isConnected) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary,
                contentColor = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.size(96.dp)
            ) {
                Icon(
                    imageVector = if (state.isConnected) Icons.Filled.Stop else Icons.Filled.Mic,
                    contentDescription = "माइक चालू या बंद करो",
                    modifier = Modifier.size(42.dp)
                )
            }

            Spacer(modifier = Modifier.height(14.dp))
            Text(
                text = if (state.isConnected) "रोकने के लिए दबाओ" else "बोलो — क्या कर ते है?",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            TextButton(onClick = { viewModel.startQuickSpeechFallback() }) {
                Text("ऑफलाइन/क्विक आदेश (SpeechRecognizer)")
            }
        }
        Spacer(modifier = Modifier.height(6.dp))
    }
}
