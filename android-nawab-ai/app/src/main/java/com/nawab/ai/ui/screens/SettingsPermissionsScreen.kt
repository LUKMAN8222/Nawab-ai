package com.nawab.ai.ui.screens

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.nawab.ai.data.LanguageMode
import com.nawab.ai.ui.viewmodel.AssistantViewModel

@Composable
fun SettingsPermissionsScreen(viewModel: AssistantViewModel) {
    val state by viewModel.uiState.collectAsState()
    val context = LocalContext.current

    Column(
        modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("सेटिंग्स और भाषा", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)

        Text("बातचीत की भाषा", style = MaterialTheme.typography.titleMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            LanguageMode.entries.forEach { mode ->
                FilterChip(
                    selected = state.languageMode == mode,
                    onClick = { viewModel.setLanguageMode(mode) },
                    label = { Text(mode.displayLabel) }
                )
            }
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outline)

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text("डार्क गोल्ड व ब्लैक मोड", style = MaterialTheme.typography.titleMedium)
                Text("प्रीमियम डार्क थीम", style = MaterialTheme.typography.bodySmall)
            }
            Switch(checked = state.darkMode, onCheckedChange = { viewModel.toggleDarkMode(it) })
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text("पसंद याद रखो", style = MaterialTheme.typography.titleMedium)
                Text("केवल तेरी मर्ज़ी से सेव होगी", style = MaterialTheme.typography.bodySmall)
            }
            Switch(checked = state.allowMemorySave, onCheckedChange = { viewModel.setAllowMemory(it) })
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outline)

        Text("Android अनुमतियाँ", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
        OutlinedButton(onClick = { context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }, modifier = Modifier.fillMaxWidth()) {
            Text("Notification Access सेटिंग खोलो")
        }
        OutlinedButton(onClick = { context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }, modifier = Modifier.fillMaxWidth()) {
            Text("वैकल्पिक Accessibility सेटिंग खोलो")
        }
        OutlinedButton(
            onClick = { context.startActivity(Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS).apply { data = Uri.parse("package:${context.packageName}") }) },
            modifier = Modifier.fillMaxWidth()
        ) { Text("ब्राइटनेस अनुमति (Modify Settings)") }
        OutlinedButton(onClick = { context.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }, modifier = Modifier.fillMaxWidth()) {
            Text("बैटरी ऑप्टिमाइज़ेशन सेटिंग खोलो")
        }
    }
}
