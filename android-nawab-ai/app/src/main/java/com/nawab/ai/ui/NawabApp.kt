package com.nawab.ai.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.nawab.ai.ui.screens.HomeVoiceScreen
import com.nawab.ai.ui.screens.NotesHistoryScreen
import com.nawab.ai.ui.screens.SettingsPermissionsScreen
import com.nawab.ai.ui.viewmodel.AssistantViewModel

@Composable
fun NawabApp(viewModel: AssistantViewModel) {
    var tab by remember { mutableIntStateOf(0) }
    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(selected = tab == 0, onClick = { tab = 0 }, icon = { Icon(Icons.Filled.Mic, null) }, label = { Text("वॉइस") })
                NavigationBarItem(selected = tab == 1, onClick = { tab = 1 }, icon = { Icon(Icons.Filled.History, null) }, label = { Text("इतिहास") })
                NavigationBarItem(selected = tab == 2, onClick = { tab = 2 }, icon = { Icon(Icons.Filled.Settings, null) }, label = { Text("सेटिंग्स") })
            }
        }
    ) { padding ->
        Box(modifier = Modifier.padding(padding)) {
            when (tab) {
                0 -> HomeVoiceScreen(viewModel)
                1 -> NotesHistoryScreen(viewModel)
                2 -> SettingsPermissionsScreen(viewModel)
            }
        }
    }
}
