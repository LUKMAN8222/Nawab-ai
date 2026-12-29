package com.nawab.ai.ui.viewmodel

import android.app.Application
import android.content.Intent
import androidx.core.content.ContextCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.nawab.ai.BuildConfig
import com.nawab.ai.NawabApplication
import com.nawab.ai.control.ActionResult
import com.nawab.ai.control.PhoneActionExecutor
import com.nawab.ai.data.ChatMessageEntity
import com.nawab.ai.data.LanguageMode
import com.nawab.ai.data.NoteEntity
import com.nawab.ai.data.PreferenceEntity
import com.nawab.ai.live.GeminiLiveClient
import com.nawab.ai.live.GeminiLiveListener
import com.nawab.ai.live.LiveToolCall
import com.nawab.ai.live.VoiceAudioEngine
import com.nawab.ai.service.VoiceForegroundService
import com.nawab.ai.voice.OfflineSpeechHelper
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import org.json.JSONObject

data class PendingConfirmation(
    val callId: String,
    val toolName: String,
    val titleHindi: String,
    val descriptionHindi: String,
    val actionLabel: String,
    val payload: JSONObject
)

data class AssistantUiState(
    val isConnected: Boolean = false,
    val isConnecting: Boolean = false,
    val isListening: Boolean = false,
    val amplitude: Float = 0f,
    val liveInputTranscript: String = "",
    val liveOutputTranscript: String = "",
    val errorHindi: String? = null,
    val statusHindi: String = "तैयार — बोलने के लिए माइक दबाओ",
    val darkMode: Boolean = true,
    val languageMode: LanguageMode = LanguageMode.BAWA_HINDI,
    val selectedVoice: String = "Zephyr",
    val allowMemorySave: Boolean = true,
    val pendingConfirmation: PendingConfirmation? = null
)

class AssistantViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as NawabApplication
    private val db = app.database
    private val store = app.secureStore
    private val executor = PhoneActionExecutor(application)
    private val speechHelper = OfflineSpeechHelper(application).also {
        it.initTts(store.languageMode)
    }

    private val _uiState = MutableStateFlow(
        AssistantUiState(
            darkMode = store.darkMode,
            languageMode = store.languageMode,
            selectedVoice = store.selectedVoice,
            allowMemorySave = store.allowMemorySave
        )
    )
    val uiState: StateFlow<AssistantUiState> = _uiState.asStateFlow()

    val notes = db.noteDao().observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val messages = db.chatDao().observeRecent()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    private var liveClient: GeminiLiveClient? = null
    private val audioEngine = VoiceAudioEngine(
        scope = viewModelScope,
        onPcmCaptured = { pcm -> liveClient?.sendPcmAudio16k(pcm) },
        onAmplitudeChanged = { amp -> _uiState.update { it.copy(amplitude = amp) } }
    )

    fun toggleVoiceSession() {
        if (_uiState.value.isConnected || _uiState.value.isConnecting) stopVoiceSession()
        else startVoiceSession()
    }

    private fun startVoiceSession() {
        viewModelScope.launch {
            _uiState.update {
                it.copy(isConnecting = true, errorHindi = null, statusHindi = "NAWAB AI जुड़ रहा है...")
            }
            if (store.keepForegroundNotification) {
                ContextCompat.startForegroundService(app, Intent(app, VoiceForegroundService::class.java))
            }
            val prefsText = db.preferenceDao().getAll().joinToString("\n") { "- ${it.prefKey}: ${it.prefValue}" }
            val systemPrompt = _uiState.value.languageMode.buildSystemInstruction(prefsText)

            liveClient = GeminiLiveClient(
                apiKey = BuildConfig.GEMINI_API_KEY,
                model = BuildConfig.GEMINI_LIVE_MODEL,
                voiceName = _uiState.value.selectedVoice,
                systemInstruction = systemPrompt,
                listener = object : GeminiLiveListener {
                    override fun onReady() {
                        audioEngine.initPlayback()
                        audioEngine.startRecording()
                        _uiState.update {
                            it.copy(
                                isConnecting = false,
                                isConnected = true,
                                isListening = true,
                                statusHindi = "सुन रहा हूँ — बोलो भाई!"
                            )
                        }
                    }

                    override fun onAudioChunk24k(pcmBytes: ByteArray) = audioEngine.playPcm24k(pcmBytes)
                    override fun onInputTranscript(text: String) = _uiState.update { it.copy(liveInputTranscript = text) }
                    override fun onOutputTranscript(text: String) = _uiState.update { it.copy(liveOutputTranscript = text) }
                    override fun onInterrupted() = audioEngine.clearPlayback()

                    override fun onTurnComplete() {
                        val u = _uiState.value.liveInputTranscript.trim()
                        val a = _uiState.value.liveOutputTranscript.trim()
                        viewModelScope.launch {
                            if (u.isNotBlank()) db.chatDao().insert(ChatMessageEntity(role = "user", text = u))
                            if (a.isNotBlank()) db.chatDao().insert(ChatMessageEntity(role = "assistant", text = a))
                        }
                        _uiState.update { it.copy(liveInputTranscript = "", liveOutputTranscript = "") }
                    }

                    override fun onToolCall(calls: List<LiveToolCall>) = calls.forEach { handleToolCall(it) }

                    override fun onError(messageHindi: String) {
                        audioEngine.stopRecording()
                        _uiState.update {
                            it.copy(isConnecting = false, isConnected = false, isListening = false, errorHindi = messageHindi, statusHindi = "रुक गया")
                        }
                    }

                    override fun onClosed() {
                        audioEngine.stopRecording()
                        _uiState.update {
                            it.copy(isConnecting = false, isConnected = false, isListening = false, statusHindi = "तैयार — फिर से दबाओ")
                        }
                    }
                }
            )
            liveClient?.connect()
        }
    }

    fun stopVoiceSession() {
        audioEngine.stopRecording()
        audioEngine.clearPlayback()
        liveClient?.disconnect()
        liveClient = null
        app.stopService(Intent(app, VoiceForegroundService::class.java))
        _uiState.update {
            it.copy(isConnecting = false, isConnected = false, isListening = false, statusHindi = "तैयार — बोलने के लिए माइक दबाओ")
        }
    }

    /** Optional local SpeechRecognizer quick command when Gemini Live isn't connected. */
    fun startQuickSpeechFallback() {
        speechHelper.listenOnce(
            languageMode = _uiState.value.languageMode,
            onResult = { spoken ->
                viewModelScope.launch {
                    db.chatDao().insert(ChatMessageEntity(role = "user", text = spoken))
                }
                if (spoken.contains("battery", true) || spoken.contains("बैटरी")) {
                    val res = executor.getBatteryStatus()
                    speechHelper.speak(res.messageHindi)
                    viewModelScope.launch { db.chatDao().insert(ChatMessageEntity(role = "action", text = res.messageHindi)) }
                } else if (spoken.contains("torch", true) || spoken.contains("टॉर्च") || spoken.contains("फ्लैश")) {
                    val res = executor.setFlashlight(!spoken.contains("बंद") && !spoken.contains("off", true))
                    speechHelper.speak(res.messageHindi)
                    viewModelScope.launch { db.chatDao().insert(ChatMessageEntity(role = "action", text = res.messageHindi)) }
                } else {
                    speechHelper.speak("मने सुना: $spoken")
                }
            },
            onError = { err -> _uiState.update { it.copy(errorHindi = err) } }
        )
    }

    private fun handleToolCall(call: LiveToolCall) {
        val args = call.args
        when (call.name) {
            "open_app" -> sendToolResultAndLog(call, executor.openApp(args.optString("appName")))
            "control_device" -> {
                val action = args.optString("action")
                val value = if (args.has("value")) args.optInt("value") else null
                val res = when (action) {
                    "flashlight_on" -> executor.setFlashlight(true)
                    "flashlight_off" -> executor.setFlashlight(false)
                    "volume_up", "volume_down", "volume_set" -> executor.adjustVolume(action, value)
                    "brightness_set" -> executor.setBrightness(value ?: 50)
                    "battery_status" -> executor.getBatteryStatus()
                    "read_notifications" -> executor.readRecentNotificationsSummary()
                    else -> executor.openSystemSettings(action)
                }
                sendToolResultAndLog(call, res)
            }
            "set_alarm_or_timer" -> {
                val res = if (args.optString("type") == "timer") {
                    executor.setTimer(args.optInt("seconds", 60), args.optString("label"))
                } else {
                    executor.setAlarm(args.optInt("hour", 7), args.optInt("minute", 0), args.optString("label"))
                }
                sendToolResultAndLog(call, res)
            }
            "search_web_or_youtube" -> sendToolResultAndLog(call, executor.searchWebOrYouTube(args.optString("platform"), args.optString("queryOrUrl")))
            "save_note_or_reminder" -> viewModelScope.launch {
                val isRem = args.optString("type") == "reminder"
                db.noteDao().insert(NoteEntity(title = args.optString("title"), content = args.optString("content"), isReminder = isRem, dueText = args.optString("dueTime").ifBlank { null }))
                sendToolResultAndLog(call, ActionResult(true, if (isRem) "रिमाइंडर सहेज दिया है।" else "नोट सहेज दिया है।"))
            }
            "save_user_preference" -> {
                if (!_uiState.value.allowMemorySave) {
                    sendToolResultAndLog(call, ActionResult(false, "मेमोरी अनुमति सेटिंग्स में बंद है।"))
                } else viewModelScope.launch {
                    db.preferenceDao().upsert(PreferenceEntity(args.optString("key"), args.optString("value")))
                    sendToolResultAndLog(call, ActionResult(true, "तारी पसंद याद रख ली है।"))
                }
            }
            "prepare_call" -> {
                val name = args.optString("contactName")
                var num = args.optString("phoneNumber")
                if (num.isBlank() && name.isNotBlank()) num = executor.findContacts(name).firstOrNull()?.phoneNumber.orEmpty()
                _uiState.update {
                    it.copy(pendingConfirmation = PendingConfirmation(call.id, call.name, "कॉल की पुष्टि करो", "$name ${if (num.isNotBlank()) "($num)" else ""} के लिए डायलर खोलने का?", "डायलर खोलो", JSONObject().put("phoneNumber", num)))
                }
            }
            "prepare_message" -> {
                val platform = args.optString("platform", "whatsapp")
                val recipient = args.optString("recipient")
                val message = args.optString("message")
                val num = if (recipient.any { it.isDigit() }) recipient else executor.findContacts(recipient).firstOrNull()?.phoneNumber.orEmpty()
                _uiState.update {
                    it.copy(pendingConfirmation = PendingConfirmation(call.id, call.name, if (platform == "sms") "SMS ड्राफ्ट तैयार" else "WhatsApp ड्राफ्ट तैयार", "किसको: $recipient\nसंदेश: $message", "ड्राफ्ट खोलो", JSONObject().put("platform", platform).put("phoneNumber", num).put("message", message)))
                }
            }
        }
    }

    fun confirmPendingAction() {
        val pending = _uiState.value.pendingConfirmation ?: return
        val res = when (pending.toolName) {
            "prepare_call" -> executor.openDialer(pending.payload.optString("phoneNumber"))
            "prepare_message" -> {
                val p = pending.payload.optString("platform")
                val n = pending.payload.optString("phoneNumber")
                val m = pending.payload.optString("message")
                if (p == "sms") executor.openSmsDraft(n, m) else executor.openWhatsAppDraft(n, m)
            }
            else -> ActionResult(false, "अमान्य क्रिया।")
        }
        sendToolResultAndLog(LiveToolCall(pending.callId, pending.toolName, pending.payload), res)
        _uiState.update { it.copy(pendingConfirmation = null) }
    }

    fun cancelPendingAction() {
        val pending = _uiState.value.pendingConfirmation ?: return
        liveClient?.sendToolResponse(pending.callId, pending.toolName, JSONObject().put("success", false).put("message", "रद्द कर दिया गया।"))
        _uiState.update { it.copy(pendingConfirmation = null) }
    }

    private fun sendToolResultAndLog(call: LiveToolCall, result: ActionResult) {
        liveClient?.sendToolResponse(call.id, call.name, JSONObject().put("success", result.success).put("message", result.messageHindi))
        viewModelScope.launch { db.chatDao().insert(ChatMessageEntity(role = "action", text = result.messageHindi)) }
    }

    fun setLanguageMode(mode: LanguageMode) {
        store.languageMode = mode
        speechHelper.updateLanguage(mode)
        _uiState.update { it.copy(languageMode = mode) }
    }

    fun toggleDarkMode(enabled: Boolean) {
        store.darkMode = enabled
        _uiState.update { it.copy(darkMode = enabled) }
    }

    fun setAllowMemory(enabled: Boolean) {
        store.allowMemorySave = enabled
        _uiState.update { it.copy(allowMemorySave = enabled) }
    }

    fun toggleNoteComplete(note: NoteEntity) = viewModelScope.launch { db.noteDao().setCompleted(note.id, !note.completed) }
    fun deleteNote(note: NoteEntity) = viewModelScope.launch { db.noteDao().delete(note) }
    fun clearHistory() = viewModelScope.launch { db.chatDao().clearAll() }

    override fun onCleared() {
        stopVoiceSession()
        audioEngine.release()
        speechHelper.release()
        super.onCleared()
    }
}
