package com.nawab.ai

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.viewmodel.compose.viewModel
import com.nawab.ai.ui.NawabApp
import com.nawab.ai.ui.theme.NawabAITheme
import com.nawab.ai.ui.viewmodel.AssistantViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val vm: AssistantViewModel = viewModel()
            val state by vm.uiState.collectAsState()
            NawabAITheme(darkTheme = state.darkMode) {
                NawabApp(viewModel = vm)
            }
        }
    }
}
